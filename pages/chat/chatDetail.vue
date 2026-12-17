<template>
	<app-layout :title="pageTitle" :hide-tab-bar="true">
		<template #['nav-left']>
			<view class="nav-back" @click="handleBack">
				<uni-icons type="left" size="26" color="#333"></uni-icons>
			</view>
		</template>
		<template #['nav-right']>
			<view class="conn-status" :class="chatStore.isConnected ? 'ok' : 'bad'">
				{{ chatStore.isConnected ? '在线' : '离线' }}
			</view>
		</template>

		<view class="detail">
			<!-- 历史消息 -->
			<scroll-view
				class="msg-scroll"
				scroll-y
				:scroll-into-view="scrollIntoId"
				:scroll-with-animation="true"
				@scrolltoupper="loadMore"
			>
				<view class="msg-list">
					<view v-if="loadingHistory" class="loading-tip">加载中...</view>
					<view v-else-if="noMore && chatStore.messages.length" class="loading-tip">
						没有更多了
					</view>

					<view
						v-for="(msg, index) in chatStore.messages"
						:key="index"
						:id="'msg-' + index"
					>
						<!-- 系统消息 -->
						<view v-if="isSystemMessage(msg)" class="system-msg">
							<text class="system-msg-text">{{ msg.content }}</text>
						</view>

						<!-- 聊天消息 -->
						<view v-else class="msg-item" :class="{ own: isOwn(msg) }">
							<image
								v-if="msg.userInfo?.avatarUrl"
								class="avatar"
								:src="setAvatarUrl(msg.userInfo.avatarUrl)"
								mode="aspectFill"
							/>
							<view
								v-else
								class="avatar"
								:style="{ backgroundColor: avatarColor(msg.userInfo?.username) }"
							>
								<text class="avatar-text">{{
									firstChar(msg.userInfo?.username || msg.userInfo?.realName)
								}}</text>
							</view>
							<view class="msg-body">
								<view class="msg-meta">
									<text class="sender">{{
										msg.userInfo?.username || '未知'
									}}</text>
									<text class="time">{{
										formatTime(msg.contentDate || msg.date)
									}}</text>
								</view>
								<view class="bubble" :class="{ own: isOwn(msg) }">
									<text class="bubble-text">{{ msg.content }}</text>
								</view>
							</view>
						</view>
					</view>

					<view id="msg-bottom" class="bottom-anchor"></view>
				</view>
			</scroll-view>

			<!-- 输入区 -->
			<view class="input-bar">
				<view class="input-row">
					<textarea
						class="ipt"
						v-model="inputText"
						placeholder="输入消息..."
						:disabled="disabled"
						auto-height
						:maxlength="500"
						:show-confirm-bar="false"
					/>
					<button
						class="send-btn"
						:disabled="disabled || !inputText.trim()"
						@click="handleSend"
					>
						发送
					</button>
				</view>
				<view class="input-actions">
					<view class="emoji-toggle" @click="showEmoji = !showEmoji">
						<text class="emoji-toggle-text">😊 表情</text>
					</view>
				</view>
				<view v-if="showEmoji" class="emoji-panel">
					<view
						v-for="emoji in emojiList"
						:key="emoji"
						class="emoji-item"
						@click="insertEmoji(emoji)"
					>
						<text class="emoji-item-text">{{ emoji }}</text>
					</view>
				</view>
			</view>

			<!-- 断线提示 -->
			<view v-if="!chatStore.isConnected" class="offline-tip" @click="reconnect">
				{{
					chatStore.isConnecting
						? '正在连接聊天服务器...'
						: '聊天已断开连接，点击重连'
				}}
			</view>
		</view>
	</app-layout>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue';
import { onLoad, onUnload } from '@dcloudio/uni-app';
import { useChatStore, formatChatTime, type ChatMessage } from '@/store/modules/chat';
import { useUserStore } from '@/store/modules/user';
import { addMessageRecord } from '@/api/chat';
import { setAvatarUrl } from '@/utils/avatarUrl';

const chatStore = useChatStore();
const userStore = useUserStore();

const chatInfo = ref<ChatMessage>({});
const inputText = ref('');
const scrollIntoId = ref('');
const loadingHistory = ref(false);
const noMore = ref(true);
const showEmoji = ref(false);

const emojiList = [
	'😊', '😂', '🤣', '❤️', '😍', '😘', '😜', '🤔',
	'👏', '👍', '🙏', '🔥', '✨', '🎉', '💯', '😭',
];

const disabled = computed(() => !chatInfo.value?.messageId || !chatStore.isConnected);

const pageTitle = computed(() => {
	const info = chatInfo.value;
	if (!info) return '聊天';
	if (info.isGroup === 1 || (info.isGroup as any) === true) {
		return info.groupName || '群聊';
	}
	return info.friendInfo?.realName || info.friendInfo?.username || '聊天';
});

onLoad(async (query: any) => {
	// 补拉用户信息
	if (!userStore.userInfo?.id) {
		try {
			await userStore.fetchUserInfo();
		} catch (e) {
			/* ignore */
		}
	}

	if (query && query.chatInfo) {
		try {
			chatInfo.value = JSON.parse(decodeURIComponent(query.chatInfo));
		} catch (e) {
			chatInfo.value = {};
		}
	} else {
		chatInfo.value = chatStore.currentChat || {};
	}

	// 会话信息可能缺失 messageId（例如未同步 friends.messageId），兜底复用或创建
	if (chatInfo.value && !chatInfo.value.messageId) {
		try {
			await ensureMessageId();
		} catch (e) {
			/* ignore */
		}
	}
	// 与消息列表联动：同步当前会话的 messageId，便于回到消息页后复用
	syncMessageIdToRecord(chatInfo.value);
	if (chatInfo.value?.messageId) {
		chatStore.messageId = chatInfo.value.messageId;
		chatStore.contentDate = chatInfo.value.date || null;
	}

	chatStore.connect(chatInfo.value);
	if (chatInfo.value && chatInfo.value.messageId) {
		loadingHistory.value = true;
		try {
			await chatStore.setMessage(
				chatInfo.value.messageId,
				chatInfo.value.date || chatInfo.value.contentDate
			);
		} finally {
			loadingHistory.value = false;
		}
		scrollToBottom();
	}
});

async function ensureMessageId() {
	const info: any = chatInfo.value || {};
	const my = userStore.userInfo || {};
	let mid: string | null = info.messageId || null;
	if (!mid && !chatStore.messageRecordList.length) {
		await chatStore.getMessageRecords();
	}
	if (!mid) {
		const fid = String(info.friendId ?? info.friendInfo?.id ?? '');
		const existed = (chatStore.messageRecordList || []).find(
			(it: any) =>
				!it.isGroup &&
				fid &&
				String(it.friendId ?? it.friendInfo?.id ?? '') === fid &&
				it.messageId
		);
		if (existed) mid = existed.messageId;
	}
	if (!mid && info.friendId) {
		const res: any = await addMessageRecord({
			userId: info.userId || my.id,
			friendId: info.friendId,
			type: 'blank',
		});
		mid = res && res.data ? res.data.id || res.data.messageId || null : res?.id || null;
	}
	if (mid) chatInfo.value = { ...info, messageId: mid };
}

function syncMessageIdToRecord(info: any) {
	if (!info || !info.messageId) return;
	const fid = String(info.friendId ?? info.friendInfo?.id ?? '');
	const records = chatStore.messageRecordList || [];
	const idx = records.findIndex((it: any) =>
		it.messageId
			? it.messageId === info.messageId
			: !it.isGroup && fid && String(it.friendId ?? it.friendInfo?.id ?? '') === fid
	);
	if (idx !== -1) {
		records[idx].messageId = info.messageId;
		records[idx].content = info.content ?? records[idx].content;
		records[idx].date = info.date ?? records[idx].date;
	} else if (fid) {
		records.unshift({ ...info });
	}
}

onUnload(() => {
	// 清理当前会话上下文，避免影响下次进入
	chatStore.messages = [];
	chatStore.messageId = null;
});

watch(
	() => chatStore.messages.length,
	() => {
		scrollToBottom();
	}
);

function scrollToBottom() {
	return nextTick(() => {
		scrollIntoId.value = '';
		setTimeout(() => {
			scrollIntoId.value = 'msg-bottom';
		}, 30);
	});
}

function loadMore() {
	// 历史消息接口暂无分页，这里仅作占位
	if (noMore.value) return;
}

async function handleSend() {
	const content = inputText.value.trim();
	if (!content) return;
	if (!chatInfo.value?.messageId) {
		uni.showToast({ title: '会话信息缺失', icon: 'none' });
		return;
	}
	if (!chatStore.isConnected) {
		uni.showToast({ title: '未连接到聊天服务器', icon: 'none' });
		return;
	}
	const flag = await chatStore.sendMessage(chatInfo.value, content);
	if (flag) {
		inputText.value = '';
		showEmoji.value = false;
		scrollToBottom();
	}
}

function insertEmoji(emoji: string) {
	inputText.value += emoji;
}

function reconnect() {
	if (chatStore.isConnecting) return;
	chatStore.connect(chatInfo.value);
}

function isSystemMessage(msg: any): boolean {
	return (
		msg.type === 'groupNotice' ||
		msg.type === 'JOIN' ||
		msg.type === 'LEAVE'
	);
}

function isOwn(msg: any): boolean {
	return String(msg.userId) === String(userStore.userInfo?.id);
}

function firstChar(name?: string): string {
	return name ? name.charAt(0).toUpperCase() : '?';
}

const colors = [
	'#2979ff',
	'#52c41a',
	'#faad14',
	'#f5222d',
	'#722ed1',
	'#13c2c2',
	'#eb2f96',
	'#fa8c16',
];
function avatarColor(name?: string): string {
	if (!name) return colors[0];
	return colors[name.length % colors.length];
}

function formatTime(t?: string): string {
	return formatChatTime(t);
}

function handleBack() {
	uni.navigateTo({
		url: '/pages/chat/chatRoom',
	});
}
</script>

<style scoped>
.nav-back {
	display: flex;
	align-items: center;
	height: 100%;
	padding: 0 16rpx;
}

.conn-status {
	font-size: 24rpx;
	padding: 4rpx 16rpx;
	border-radius: 20rpx;
}
.conn-status.ok {
	color: #52c41a;
	background-color: rgba(82, 196, 26, 0.1);
}
.conn-status.bad {
	color: #f5222d;
	background-color: rgba(245, 34, 45, 0.1);
}

.detail {
	display: flex;
	flex-direction: column;
	height: 100%;
	background-color: #f5f6fa;
	position: relative;
}

.msg-scroll {
	flex: 1;
	min-height: 0;
}
.msg-list {
	padding: 24rpx;
}
.loading-tip {
	text-align: center;
	font-size: 24rpx;
	color: #999;
	padding: 16rpx 0;
}

.system-msg {
	text-align: center;
	margin: 12rpx 0;
}
.system-msg-text {
	font-size: 22rpx;
	color: #fff;
	background-color: rgba(0, 0, 0, 0.2);
	padding: 6rpx 20rpx;
	border-radius: 20rpx;
}

.msg-item {
	display: flex;
	margin-bottom: 28rpx;
}
.msg-item.own {
	flex-direction: row-reverse;
}

.avatar {
	width: 72rpx;
	height: 72rpx;
	border-radius: 12rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	flex-shrink: 0;
}
.avatar-text {
	color: #fff;
	font-size: 30rpx;
	font-weight: 600;
}

.msg-body {
	max-width: 70%;
	margin: 0 16rpx;
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	flex-shrink: 1;
	overflow: hidden;
}
.msg-item.own .msg-body {
	align-items: flex-end;
}

.msg-meta {
	display: flex;
	align-items: center;
	gap: 12rpx;
	margin-bottom: 8rpx;
}
.msg-item.own .msg-meta {
	flex-direction: row-reverse;
}
.sender {
	font-size: 24rpx;
	color: #333;
	font-weight: 500;
}
.time {
	font-size: 22rpx;
	color: #bbb;
}

.bubble {
	background-color: #fff;
	border-radius: 16rpx;
	padding: 18rpx 24rpx;
	box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.06);
	max-width: 100%;
}
.bubble.own {
	background-color: #2979ff;
}
.bubble-text {
	font-size: 28rpx;
	line-height: 1.5;
	color: #333;
	word-break: break-all;
	white-space: pre-wrap;
}
.bubble.own .bubble-text {
	color: #fff;
}

.input-bar {
	background-color: #fff;
	border-top: 1rpx solid #eee;
	padding: 16rpx 24rpx;
	padding-bottom: calc(16rpx + constant(safe-area-inset-bottom));
	padding-bottom: calc(16rpx + env(safe-area-inset-bottom));
	flex-shrink: 0;
}
.input-row {
	display: flex;
	align-items: flex-end;
	gap: 16rpx;
}
	.ipt {
		flex: 1;
		min-height: 72rpx;
		max-height: 180rpx;
		background-color: #f5f6fa;
		border-radius: 16rpx;
		padding: 16rpx 24rpx;
		font-size: 28rpx;
		line-height: 40rpx;
	}
.send-btn {
	margin: 0;
	height: 72rpx;
	line-height: 72rpx;
	font-size: 28rpx;
	color: #fff;
	background-color: #2979ff;
	border-radius: 16rpx;
	padding: 0 32rpx;
	flex-shrink: 0;
}
.send-btn[disabled] {
	background-color: #c8d6f0;
	color: #fff;
}
.input-actions {
	display: flex;
	align-items: center;
	margin-top: 12rpx;
}
.emoji-toggle-text {
	font-size: 26rpx;
	color: #666;
}

.emoji-panel {
	display: flex;
	flex-wrap: wrap;
	gap: 12rpx;
	margin-top: 12rpx;
	padding: 16rpx;
	background-color: #fafafa;
	border-radius: 12rpx;
}
.emoji-item {
	width: 64rpx;
	height: 64rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	border-radius: 8rpx;
}
.emoji-item:active {
	background-color: #f0f0f0;
}
.emoji-item-text {
	font-size: 40rpx;
}

.offline-tip {
	position: absolute;
	left: 50%;
	bottom: 200rpx;
	transform: translateX(-50%);
	background-color: rgba(245, 34, 45, 0.9);
	color: #fff;
	font-size: 24rpx;
	padding: 10rpx 24rpx;
	border-radius: 24rpx;
}

.bottom-anchor {
	height: 1rpx;
}
</style>
