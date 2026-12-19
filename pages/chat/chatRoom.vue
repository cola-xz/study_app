<template>
	<app-layout title="消息">
		<view class="page">
			<!-- 连接状态 -->
			<view v-if="!chatStore.isConnected" class="conn-bar">
				<text class="conn-text">{{
					chatStore.isConnecting ? '正在连接聊天服务器...' : '聊天已断开连接'
				}}</text>
				<text v-if="!chatStore.isConnecting" class="conn-retry" @click="reconnect">
					点击重连
				</text>
			</view>
			<view v-if="false && stompLog" class="stomp-debug">
				<text class="stomp-debug-text" selectable>{{ stompLog }}</text>
				<text class="stomp-debug-btn" @click="copyStompLog">复制日志</text>
			</view>

			<!-- 空态 -->
			<view v-if="!conversations.length" class="empty">
				<text class="empty-icon">💬</text>
				<text class="empty-text">暂无消息，去联系人和好友聊聊吧</text>
				<button class="empty-btn" @click="goContacts">去好友列表</button>
			</view>

			<!-- 会话列表 -->
			<scroll-view v-else class="conv-scroll" scroll-y>
				<uni-list :border="false" class="conv-list">
					<uni-list-chat
						v-for="(item, index) in conversations"
						:key="item.messageId || index"
						:title="conversationTitle(item)"
						:note="conversationNote(item)"
						:time="formatTime(item.date)"
						:badgeText="
							item.unreadCount > 0
								? item.unreadCount > 99
									? '99+'
									: String(item.unreadCount)
								: ''
						"
						badgePositon="right"
						:avatar="isGroupItem(item) ? '' : singleAvatar(item)"
						:avatarList="isGroupItem(item) ? groupAvatarList(item) : []"
						clickable
						@click="openChat(item)"
					>
						<template #header>
							<view
								v-if="isGroupItem(item) && !groupAvatarList(item).length"
								class="avatar-placeholder avatar-single group-fallback"
							>
								<text class="avatar-char">{{ firstChar(item.groupName) }}</text>
							</view>
							<view
								v-else-if="!isGroupItem(item) && !singleAvatar(item)"
								class="avatar-placeholder avatar-single group-fallback"
								:style="{
									backgroundColor: avatarColor(
										item.friendInfo?.username || item.friendInfo?.realName
									),
								}"
							>
								<text class="avatar-char">{{
									firstChar(
										item.friendInfo?.username || item.friendInfo?.realName
									)
								}}</text>
							</view>
						</template>
					</uni-list-chat>
				</uni-list>
			</scroll-view>
		</view>
	</app-layout>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { onLoad, onShow } from '@dcloudio/uni-app';
import { useChatStore, formatChatTime } from '@/store/modules/chat';
import { useUserStore } from '@/store/modules/user';
import { setAvatarUrl } from '@/utils/avatarUrl';
import { getStompDebugLog, getStompDebugInfo, stompDebugTick } from '@/utils/stomp';

const chatStore = useChatStore();
const userStore = useUserStore();

const stompLog = computed(() => {
	stompDebugTick.value;
	if (chatStore.isConnected) return '';
	return getStompDebugLog().join('\n') + '\n' + getStompDebugInfo();
});

function copyStompLog() {
	uni.setClipboardData({
		data: getStompDebugLog().join('\n') + '\n' + getStompDebugInfo(),
	});
}

const conversations = computed<any[]>(() => {
	const list = chatStore.messageRecordList || [];
	// 过滤掉没有有效 messageId 的空白会话，避免从好友列表新建会话后出现空项
	return list.filter((it: any) => {
		if (!it) return false;
		if (it.type === 'blank' && !it.messageId) return false;
		return true;
	});
});

async function init() {
	const uid = userStore.userInfo?.id;
	if (uid && !userStore.friendList.length) {
		userStore.setFriendList();
	}
	chatStore.connect();
	await chatStore.getMessageRecords();
	syncRecordMessageIdsToFriends();
	chatStore.subscribeGroupChat();
}

let hasInited = false;

function runInit() {
	hasInited = true;
	init();
}

onLoad(() => {
	// 登录后可能尚未拉取用户信息，补拉一次
	if (!userStore.userInfo?.id) {
		userStore.fetchUserInfo().then(runInit).catch(() => {});
	} else {
		runInit();
	}
});

onShow(async () => {
	if (!userStore.userInfo?.id) return;
	if (!hasInited) return;
	await chatStore.getMessageRecords();
	syncRecordMessageIdsToFriends();
});

/** 把消息列表中的 messageId 同步到好友列表，避免好友列表重复创建空白会话 */
function syncRecordMessageIdsToFriends() {
	const records = chatStore.messageRecordList || [];
	if (!records.length) return;
	const map: Record<string, string> = {};
	records.forEach((it: any) => {
		if (isGroupItem(it) || !it.messageId) return;
		const fid = String(it.friendId ?? it.friendInfo?.id ?? '');
		if (fid) map[fid] = it.messageId;
	});
	userStore.friendList.forEach((item: any) => {
		const fid = String(item.friendId ?? item.friendInfo?.id ?? item.userId ?? '');
		const mid = map[fid];
		if (!mid) return;
		item.messageId = mid;
		if (item.friendInfo) item.friendInfo.messageId = mid;
	});
	/* 同时同步到当前会话列表中的 friendInfo，便于会话项复用 */
	records.forEach((it: any) => {
		if (isGroupItem(it) || !it.friendInfo?.id) return;
		const mid = map[String(it.friendInfo.id)];
		if (mid) it.friendInfo.messageId = mid;
	});
}

function reconnect() {
	chatStore.disconnect();
	setTimeout(() => {
		chatStore.connect();
	}, 500);
}

function goContacts() {
	uni.navigateTo({ url: '/pages/chat/chatUser' });
}

function openChat(item: any) {
	const merged: any = { ...item };
	if (!merged.userId) merged.userId = userStore.userInfo?.id || '';
	if (!merged.isGroup && !merged.friendInfo) {
		merged.friendInfo = { id: item.friendId };
	}
	// 会话页点进聊天页时同步当前会话上下文，便于消息页/详情页联动
	if (merged.messageId) {
		chatStore.messageId = merged.messageId;
		chatStore.contentDate = merged.date || merged.contentDate || null;
		chatStore.clearUnread(merged.messageId);
	}
	const info = JSON.stringify(merged);
	uni.navigateTo({
		url: `/pages/chat/chatDetail?chatInfo=${encodeURIComponent(info)}`,
	});
}

function isGroupItem(item: any): boolean {
	return !!item && (item.isGroup === 1 || item.isGroup === true || item.isGroup === '1');
}

function conversationTitle(item: any): string {
	if (isGroupItem(item)) {
		return item.groupName || '群聊';
	}
	return item.friendInfo?.realName || item.friendInfo?.username || '未命名';
}

function conversationNote(item: any): string {
	if (item.type === 'blank') return '';
	return item.content || '';
}

function singleAvatar(item: any): string {
	const url = item.friendInfo?.avatarUrl;
	if (!url) return '';
	return setAvatarUrl(url) || '';
}

function groupAvatars(item: any): string[] {
	const list: any[] = Array.isArray(item.groupList) ? item.groupList : [];
	return list.map((u: any) => (u?.avatarUrl ? setAvatarUrl(u.avatarUrl) || '' : ''));
}

function groupAvatarList(item: any): any[] {
	const list: any[] = Array.isArray(item.groupList) ? item.groupList : [];
	const result = list
		.filter((u: any) => !!u?.avatarUrl)
		.slice(0, 4)
		.map((u: any) => ({ url: setAvatarUrl(u.avatarUrl) || '' }));
	if (!result.length) {
		const url = singleAvatar(item);
		if (url) result.push({ url });
	}
	return result;
}

function groupChar(item: any, index: number): string {
	const list: any[] = Array.isArray(item.groupList) ? item.groupList : [];
	const u = list[index];
	return firstChar(u?.realName || u?.username || '?');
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
</script>

<style scoped>
.page {
	display: flex;
	flex-direction: column;
	height: 100%;
	background-color: #eff2f8;
}

.conn-bar {
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 16rpx;
	height: 56rpx;
	font-size: 24rpx;
	color: #f5222d;
	background-color: rgba(245, 34, 45, 0.08);
	flex-shrink: 0;
}
.conn-retry {
	color: #2979ff;
	text-decoration: underline;
}

.stomp-debug {
	max-height: 300rpx;
	overflow-y: auto;
	padding: 12rpx 20rpx;
	background-color: #1e1e1e;
	flex-shrink: 0;
}
.stomp-debug-text {
	display: block;
	font-size: 20rpx;
	line-height: 1.5;
	color: #9cdcfe;
	white-space: pre-wrap;
	word-break: break-all;
}
.stomp-debug-btn {
	display: inline-block;
	margin-top: 8rpx;
	font-size: 22rpx;
	color: #2979ff;
	text-decoration: underline;
}

.empty {
	flex: 1;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 24rpx;
	padding: 0 40rpx;
}
.empty-icon {
	font-size: 96rpx;
}
.empty-text {
	font-size: 28rpx;
	color: #999;
}
.empty-btn {
	margin: 0;
	font-size: 28rpx;
	color: #fff;
	background-color: #2979ff;
	border-radius: 36rpx;
	padding: 0 40rpx;
	height: 72rpx;
	line-height: 72rpx;
}

.conv-scroll {
	flex: 1;
	min-height: 0;
	background-color: #eff2f8;
}

.conv-list {
	background-color: #eff2f8;
}

.conv-list :deep(.uni-list) {
	background-color: #eff2f8;
}

.conv-list :deep(.uni-list-item),
.conv-list :deep(.uni-list-chat) {
	background-color: #ffffff;
	margin: 16rpx 24rpx 0;
	border-radius: 16rpx;
}

.avatar-placeholder {
	width: 90rpx;
	height: 90rpx;
	border-radius: 10rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	background-color: #2979ff;
	margin: 8rpx;
}
.group-fallback {
	position: absolute;
	left: 15rpx;
	top: 10rpx;
	margin: 0;
	width: 90rpx;
	height: 90rpx;
	z-index: 1;
}
.avatar-char {
	color: #fff;
	font-size: 36rpx;
	font-weight: 600;
}
</style>
