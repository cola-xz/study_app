<template>
	<app-layout title="联系人">
		<template #['nav-right']>
			<view class="nav-actions">
				<view class="nav-action" @click="toggleSearch">
					<text class="nav-action-text">{{ showSearch ? '取消' : '添加好友' }}</text>
				</view>
				<view class="nav-action" @click="openGroupModal">
					<text class="nav-action-text">新建群聊</text>
				</view>
			</view>
		</template>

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

			<!-- 搜索/添加用户 -->
			<view v-if="showSearch" class="search-bar">
				<input
					class="search-ipt"
					v-model="searchValue"
					type="text"
					placeholder="搜索用户名 / 真实姓名"
					confirm-type="search"
					@confirm="onSearch"
				/>
				<button class="search-btn" :disabled="searchLoading" @click="onSearch">
					搜索
				</button>
			</view>

			<view v-if="showSearch" class="search-result">
				<view v-if="searchLoading" class="search-tip">搜索中...</view>
				<view v-else-if="!searchList.length && searched" class="search-tip">
					未找到用户
				</view>
				<view
					v-for="(item, index) in searchList"
					:key="index"
					class="result-item"
				>
					<image
						v-if="item.avatarUrl"
						class="avatar"
						:src="setAvatarUrl(item.avatarUrl)"
						mode="aspectFill"
					/>
					<view
						v-else
						class="avatar"
						:style="{ backgroundColor: avatarColor(item.username) }"
					>
						<text class="avatar-text">{{ firstChar(item.username) }}</text>
					</view>
					<view class="result-info">
						<text class="result-name">{{ item.username }}</text>
						<text class="result-real">{{ item.realName || '无' }}</text>
					</view>
					<button
						class="add-btn"
						:disabled="isFriend(item) || isSelf(item)"
						@click="handleAdd(item)"
					>
						{{ isSelf(item) ? '自己' : isFriend(item) ? '已是好友' : '加好友' }}
					</button>
				</view>
			</view>

			<!-- 好友申请 -->
			<view
				v-if="chatStore.friendRequestList.length"
				class="req-entry"
				@click="showRequests = !showRequests"
			>
				<text class="req-title">好友申请</text>
				<view class="req-badge">
					<text class="req-badge-text">{{
						chatStore.friendRequestList.length
					}}</text>
				</view>
				<text class="req-arrow">{{ showRequests ? '▾' : '▸' }}</text>
			</view>
			<view
				v-if="showRequests && chatStore.friendRequestList.length"
				class="req-list"
			>
				<view
					v-for="(item, index) in chatStore.friendRequestList"
					:key="index"
					class="req-item"
				>
					<image
						v-if="item.userInfo.avatarUrl"
						class="avatar"
						:src="setAvatarUrl(item.userInfo.avatarUrl)"
						mode="aspectFill"
					/>
					<view
						v-else
						class="avatar"
						:style="{ backgroundColor: avatarColor(item.userInfo.username) }"
					>
						<text class="avatar-text">{{ firstChar(item.userInfo.username) }}</text>
					</view>
					<view class="result-info">
						<text class="result-name">{{ item.userInfo.username }}</text>
						<text class="result-real">{{ item.userInfo.realName || '无' }}</text>
					</view>
					<view class="req-actions">
						<button class="mini-btn refuse" @click="handleRequest(item, 2)">
							拒绝
						</button>
						<button class="mini-btn accept" @click="handleRequest(item, 1)">
							接受
						</button>
					</view>
				</view>
			</view>

			<!-- 联系人列表 -->
			<scroll-view v-if="!showSearch" class="contact-scroll" scroll-y>
				<view v-if="!contactList.length" class="empty">
					<view class="empty-icon">👥</view>
					<text class="empty-text">您暂无好友，点击右上角「添加好友」</text>
				</view>

				<view v-for="(group, gi) in list" :key="gi" class="contact-group">
					<view class="group-letter">{{ group.letter }}</view>
					<view
						v-for="(friend, fi) in group.data"
						:key="fi"
						class="contact-item"
						@click="openChat(friend)"
					>
						<image
							v-if="friend.avatarUrl"
							class="avatar"
							:src="setAvatarUrl(friend.avatarUrl)"
							mode="aspectFill"
						/>
						<view
							v-else
							class="avatar"
							:style="{ backgroundColor: avatarColor(friend.username) }"
						>
							<text class="avatar-text">{{ firstChar(friend.username) }}</text>
						</view>
						<view class="contact-info">
							<text class="contact-name">{{ friend.realName || friend.username }}</text>
							<text class="contact-real">{{ friend.username }}</text>
						</view>
						<text class="chat-arrow">💬</text>
					</view>
				</view>
			</scroll-view>

			<!-- 新建群聊弹窗 -->
			<view v-if="showGroupModal" class="modal-mask" @click="closeGroupModal">
				<view class="modal" @click.stop>
					<view class="modal-header">
						<text class="modal-title">新建群聊</text>
						<text class="modal-close" @click="closeGroupModal">×</text>
					</view>
					<view class="modal-body">
						<view class="form-item">
							<text class="form-label">群聊名称</text>
							<input
								class="form-ipt"
								v-model="groupName"
								type="text"
								placeholder="请输入群聊名称"
								:maxlength="30"
							/>
						</view>
						<view class="form-item">
							<text class="form-label">选择成员（{{ selectedFriends.length }}）</text>
							<view class="member-list">
								<view
									v-if="!contactList.length"
									class="member-empty"
								>
									<text class="member-empty-text">暂无好友可选</text>
								</view>
								<view
									v-for="(friend, index) in contactList"
									:key="friend.id || index"
									class="member-item"
									@click="toggleMember(friend)"
								>
									<view
										class="checkbox"
										:class="{ checked: isSelected(friend) }"
									>
										<text v-if="isSelected(friend)" class="checkbox-mark">✓</text>
									</view>
									<view class="member-info">
										<text class="member-name">{{
											friend.realName || friend.username
										}}</text>
										<text class="member-sub">{{ friend.username }}</text>
									</view>
								</view>
							</view>
						</view>
					</view>
					<view class="modal-footer">
						<button class="modal-btn cancel" @click="closeGroupModal">取消</button>
						<button
							class="modal-btn confirm"
							:disabled="groupLoading"
							@click="handleCreateGroup"
						>
							创建
						</button>
					</view>
				</view>
			</view>
		</view>
	</app-layout>
</template>

<script lang="ts" setup>
import { ref, computed } from 'vue';
import { onLoad, onShow } from '@dcloudio/uni-app';
import {
	getFriendList,
	searchUserList,
	addFriend,
	dealWithFriendRequest,
} from '@/api/user';
import { addGroupChat, addMessageRecord } from '@/api/chat';
import { useChatStore } from '@/store/modules/chat';
import { useUserStore } from '@/store/modules/user';
import { setAvatarUrl } from '@/utils/avatarUrl';

const chatStore = useChatStore();
const userStore = useUserStore();

const list = ref<any[]>([]);
const contactList = ref<any[]>([]);
const showSearch = ref(false);
const showRequests = ref(false);
const searchValue = ref('');
const searchList = ref<any[]>([]);
const searchLoading = ref(false);
const searched = ref(false);

const showGroupModal = ref(false);
const groupName = ref('');
const selectedFriends = ref<any[]>([]);
const groupLoading = ref(false);

let hasInited = false;

onLoad(() => {
	hasInited = true;
	init();
});

onShow(() => {
	if (!hasInited) return;
	if (userStore.userInfo?.id) {
		chatStore.connect();
		chatStore.setRequestFriendList();
	}
});

async function init() {
	if (!userStore.userInfo?.id) {
		try {
			await userStore.fetchUserInfo();
		} catch (e) {
			return;
		}
	}
	await setFriendList();
	chatStore.connect();
	chatStore.setRequestFriendList();
}

async function setFriendList() {
	list.value = [];
	contactList.value = [];

	const uid = userStore.userInfo?.id;
	let data: any[] = [];
	if (uid) {
		const res: any = await getFriendList({ userId: uid, isAgree: 1 });
		if (res && res.code == 200) data = res.data || [];
	}

	data.forEach((element: any) => {
		const info = element.friendInfo || element.receiveUserInfo || {};
		if (!info || !info.id) return;
		info.messageId = element.messageId || info.messageId || null;
		contactList.value.push(info);
		const letter = (info.username || '#')[0].toUpperCase();
		const index = list.value.findIndex((it: any) => it.letter === letter);
		if (index === -1) {
			list.value.push({ letter, data: [info] });
		} else {
			list.value[index].data.push(info);
		}
	});
	list.value.sort((a: any, b: any) =>
		a.letter < b.letter ? -1 : a.letter > b.letter ? 1 : 0
	);
}

function toggleSearch() {
	showSearch.value = !showSearch.value;
	if (!showSearch.value) {
		searchValue.value = '';
		searchList.value = [];
		searched.value = false;
	}
}

async function onSearch() {
	const kw = searchValue.value.trim();
	if (!kw) {
		uni.showToast({ title: '请输入搜索内容', icon: 'none' });
		return;
	}
	searchLoading.value = true;
	searched.value = false;
	searchList.value = [];
	try {
		const res: any = await searchUserList({ searchString: kw });
		if (res && res.code == 200) searchList.value = res.data || [];
	} catch (e) {
		uni.showToast({ title: '搜索失败', icon: 'none' });
	} finally {
		searchLoading.value = false;
		searched.value = true;
	}
}

function isSelf(item: any): boolean {
	return String(item.id) === String(userStore.userInfo?.id);
}

function isFriend(item: any): boolean {
	return contactList.value.some((it: any) => String(it.id) === String(item.id));
}

async function handleAdd(item: any) {
	if (isFriend(item) || isSelf(item)) return;
	const my = userStore.userInfo || {};
	try {
		// 建立待同意的好友申请记录
		await addFriend({
			userId: my.id,
			friendId: item.id,
			isAgree: 0,
		});
		// 通过 STOMP 推送好友申请通知给对方
		chatStore.sendFriendRequest(
			{
				id: my.id,
				username: my.username,
				realName: my.realName,
				avatarUrl: my.avatarUrl,
			},
			{
				id: item.id,
				username: item.username,
				realName: item.realName,
				avatarUrl: item.avatarUrl,
			},
			0,
			`${my.username || my.realName || '用户'} 请求添加你为好友`
		);
		uni.showToast({ title: '好友申请已发送', icon: 'none' });
	} catch (e) {
		uni.showToast({ title: '发送失败', icon: 'none' });
	}
}

async function handleRequest(item: any, isAgree: number) {
	const my = userStore.userInfo || {};
	try {
		item = item.friendInfo;
		await dealWithFriendRequest({
			userId: my.id,
			friendId: item.id,
			isAgree,
		});
		// 通知对方处理结果
		chatStore.sendFriendRequest(
			{
				id: my.id,
				username: my.username,
				realName: my.realName,
				avatarUrl: my.avatarUrl,
			},
			{
				id: item.id,
				username: item.username,
				realName: item.realName,
				avatarUrl: item.avatarUrl,
			},
			isAgree,
			isAgree === 1 ? '同意了你的好友申请' : '拒绝了你的好友申请'
		);
		chatStore.removeFriendRequest(my.id, item.id);
		if (isAgree === 1) {
			await setFriendList();
			userStore.setFriendList(contactList.value.map((f: any) => ({
				friendId: f.id,
				friendInfo: f,
				isAgree: 1,
			})));
		}
		uni.showToast({ title: isAgree === 1 ? '已接受' : '已拒绝', icon: 'none' });
	} catch (e) {
		uni.showToast({ title: '操作失败', icon: 'none' });
	}
}

async function openChat(friend: any) {
	const my = userStore.userInfo || {};
	try {
		// 优先复用好友记录上的 messageId，避免每次新建空白会话导致历史消息为空
		let messageId: string | null = friend.messageId || null;
		if (!messageId && !chatStore.messageRecordList.length) {
			await chatStore.getMessageRecords();
		}
		if (!messageId) {
			const existed = (chatStore.messageRecordList || []).find(
				(it: any) =>
					!it.isGroup &&
					String(it.friendId ?? it.friendInfo?.id ?? '') === String(friend.id) &&
					it.messageId
			);
			if (existed) messageId = existed.messageId;
		}
		let recordExists = !!messageId;
		if (!messageId) {
			// 打开或创建私聊会话
			const res: any = await addMessageRecord({
				userId: my.id,
				friendId: friend.id,
				type: 'blank',
			});
			messageId =
				res && res.data
					? res.data.id || res.data.messageId || null
					: res && res.id
						? res.id
						: null;
			recordExists = false;
		} else {
			// 打开或创建私聊会话
			await addMessageRecord({
				id: messageId,
				type: 'blank',
				userId: my.id,
				content: null,
			});
		}
		updateFriendMessageId(friend.id, messageId);
		// 新建会话后刷新消息列表，便于消息页展示该会话
		if (!recordExists) {
			try {
				await chatStore.getMessageRecords();
			} catch (e) {
				/* ignore */
			}
		}
		// 从消息列表中找已有的会话记录，复用它（保留预览文本和时间），避免消息页出现空白会话
		const record = (chatStore.messageRecordList || []).find(
			(it: any) =>
				!it.isGroup &&
				messageId &&
				(it.messageId === messageId ||
					String(it.friendId ?? it.friendInfo?.id ?? '') === String(friend.id))
		);
		const chatInfo: any = {
			messageId,
			isGroup: 0,
			type: record?.type || 'blank',
			content: record?.content || '',
			date: record?.date || '',
			userId: my.id,
			userInfo: {
				id: my.id,
				username: my.username,
				realName: my.realName,
				avatarUrl: my.avatarUrl,
			},
			friendId: friend.id,
			friendInfo: {
				id: friend.id,
				username: friend.username,
				realName: friend.realName,
				avatarUrl: friend.avatarUrl,
			},
		};
		uni.navigateTo({
			url: `/pages/chat/chatDetail?chatInfo=${encodeURIComponent(
				JSON.stringify(chatInfo)
			)}`,
		});
	} catch (e) {
		uni.showToast({ title: '打开会话失败', icon: 'none' });
	}
}

function updateFriendMessageId(friendId: any, messageId: string | null) {
	if (!messageId) return;
	contactList.value.forEach((f: any) => {
		if (String(f.id) === String(friendId)) f.messageId = messageId;
	});
	list.value.forEach((group: any) => {
		(group.data || []).forEach((f: any) => {
			if (String(f.id) === String(friendId)) f.messageId = messageId;
		});
	});
}

function openGroupModal() {
	showGroupModal.value = true;
	groupName.value = '';
	selectedFriends.value = [];
}

function closeGroupModal() {
	showGroupModal.value = false;
}

function isSelected(friend: any): boolean {
	return selectedFriends.value.some((f: any) => String(f.id) === String(friend.id));
}

function toggleMember(friend: any) {
	if (isSelected(friend)) {
		selectedFriends.value = selectedFriends.value.filter(
			(f: any) => String(f.id) !== String(friend.id)
		);
	} else {
		selectedFriends.value.push(friend);
	}
}

async function handleCreateGroup() {
	const name = groupName.value.trim();
	if (!name) {
		uni.showToast({ title: '请输入群聊名称', icon: 'none' });
		return;
	}
	if (!selectedFriends.value.length) {
		uni.showToast({ title: '请选择群成员', icon: 'none' });
		return;
	}
	const my = userStore.userInfo || {};
	const memberIds = selectedFriends.value
		.map((f: any) => f.id)
		.concat(my.id ? [my.id] : [])
		.join(',');
	groupLoading.value = true;
	try {
		// 创建群聊
		await addGroupChat({
			groupName: name,
			groupUserId: memberIds,
			content: `创建了群聊「${name}」`,
		});
		// 拉取群列表并订阅
		chatStore.groupList = [];
		await chatStore.subscribeGroupChat();
		await chatStore.getMessageRecords();
		closeGroupModal();
		uni.showToast({ title: '群聊创建成功', icon: 'success' });
	} catch (e) {
		uni.showToast({ title: '创建群聊失败', icon: 'none' });
	} finally {
		groupLoading.value = false;
	}
}

function reconnect() {
	chatStore.disconnect();
	setTimeout(() => {
		chatStore.connect();
	}, 500);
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
</script>

<style scoped>
.page {
	display: flex;
	flex-direction: column;
	height: 100%;
	background-color: #eff2f8;
}

.nav-actions {
	display: flex;
	align-items: center;
	gap: 20rpx;
}
.nav-action {
	padding: 0 8rpx;
}
.nav-action-text {
	font-size: 26rpx;
	color: #2979ff;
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

.search-bar {
	display: flex;
	align-items: center;
	gap: 16rpx;
	padding: 16rpx 24rpx;
	background-color: #fff;
	flex-shrink: 0;
}
	.search-ipt {
		flex: 1;
		height: 68rpx;
		line-height: 68rpx;
		background-color: #eff2f8;
		border-radius: 34rpx;
		padding: 0 28rpx;
		font-size: 28rpx;
	}
.search-btn {
	margin: 0;
	height: 68rpx;
	line-height: 68rpx;
	font-size: 28rpx;
	color: #fff;
	background-color: #2979ff;
	border-radius: 34rpx;
	padding: 0 32rpx;
}

.search-result {
	background-color: #fff;
	flex-shrink: 0;
}
.search-tip {
	text-align: center;
	font-size: 26rpx;
	color: #999;
	padding: 32rpx 0;
}

.avatar {
	width: 84rpx;
	height: 84rpx;
	border-radius: 14rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	flex-shrink: 0;
}
.avatar-text {
	color: #fff;
	font-size: 32rpx;
	font-weight: 600;
}

.result-item,
.req-item,
.contact-item {
	display: flex;
	align-items: center;
	padding: 20rpx 24rpx;
	border-bottom: 1rpx solid #f0f0f0;
}
.result-item:active,
.contact-item:active {
	background-color: #f5f7fa;
}

.result-info,
.contact-info {
	flex: 1;
	min-width: 0;
	margin-left: 20rpx;
	display: flex;
	flex-direction: column;
	gap: 6rpx;
}
.result-name,
.contact-name {
	font-size: 30rpx;
	color: #333;
	font-weight: 500;
	overflow: hidden;
	white-space: nowrap;
	text-overflow: ellipsis;
}
.result-real,
.contact-real {
	font-size: 24rpx;
	color: #999;
	overflow: hidden;
	white-space: nowrap;
	text-overflow: ellipsis;
}

.add-btn,
.mini-btn {
	margin: 0;
	font-size: 24rpx;
	height: 60rpx;
	line-height: 60rpx;
	border-radius: 30rpx;
	padding: 0 28rpx;
	flex-shrink: 0;
}
.add-btn {
	color: #fff;
	background-color: #2979ff;
}
.add-btn[disabled] {
	background-color: #e0e0e0;
	color: #999;
}

.req-actions {
	display: flex;
	gap: 16rpx;
}
.mini-btn.refuse {
	color: #f5222d;
	background-color: rgba(245, 34, 45, 0.1);
}
.mini-btn.accept {
	color: #fff;
	background-color: #52c41a;
}

.req-entry {
	display: flex;
	align-items: center;
	padding: 24rpx;
	background-color: #fff;
	border-bottom: 1rpx solid #f0f0f0;
	flex-shrink: 0;
}
.req-title {
	flex: 1;
	font-size: 30rpx;
	color: #333;
	font-weight: 500;
}
.req-badge {
	min-width: 36rpx;
	height: 36rpx;
	border-radius: 18rpx;
	background-color: #f5222d;
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 0 10rpx;
	margin-right: 12rpx;
}
.req-badge-text {
	color: #fff;
	font-size: 22rpx;
}
.req-arrow {
	font-size: 26rpx;
	color: #999;
}
.req-list {
	background-color: #fff;
	max-height: 40vh;
	overflow-y: auto;
	flex-shrink: 0;
}

.contact-scroll {
	flex: 1;
	min-height: 0;
}
.group-letter {
	padding: 12rpx 24rpx;
	font-size: 24rpx;
	color: #999;
	background-color: #f0f2f5;
}
.chat-arrow {
	font-size: 34rpx;
}

.empty {
	flex: 1;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 24rpx;
	padding: 120rpx 0;
}
.empty-icon {
	font-size: 96rpx;
}
.empty-text {
	font-size: 28rpx;
	color: #999;
}

/* 新建群聊弹窗 */
.modal-mask {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	z-index: 999;
	background-color: rgba(0, 0, 0, 0.45);
	display: flex;
	align-items: center;
	justify-content: center;
}
.modal {
	width: 86%;
	max-height: 80vh;
	background-color: #fff;
	border-radius: 20rpx;
	display: flex;
	flex-direction: column;
	overflow: hidden;
}
.modal-header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 28rpx 30rpx;
	border-bottom: 1rpx solid #f0f0f0;
}
.modal-title {
	font-size: 32rpx;
	font-weight: 600;
	color: #333;
}
.modal-close {
	font-size: 44rpx;
	color: #999;
	line-height: 1;
}
.modal-body {
	padding: 24rpx 30rpx;
	overflow-y: auto;
}
.form-item {
	margin-bottom: 28rpx;
}
.form-label {
	display: block;
	font-size: 26rpx;
	color: #666;
	margin-bottom: 14rpx;
}
	.form-ipt {
		height: 76rpx;
		line-height: 76rpx;
		background-color: #eff2f8;
		border-radius: 14rpx;
		padding: 0 24rpx;
		font-size: 28rpx;
	}
.member-list {
	max-height: 46vh;
	overflow-y: auto;
	border-radius: 14rpx;
	background-color: #fafafa;
}
.member-empty {
	padding: 32rpx;
	text-align: center;
}
.member-empty-text {
	font-size: 26rpx;
	color: #999;
}
.member-item {
	display: flex;
	align-items: center;
	padding: 18rpx 20rpx;
	border-bottom: 1rpx solid #f0f0f0;
}
.checkbox {
	width: 40rpx;
	height: 40rpx;
	border-radius: 8rpx;
	border: 2rpx solid #ccc;
	display: flex;
	align-items: center;
	justify-content: center;
	margin-right: 20rpx;
	flex-shrink: 0;
}
.checkbox.checked {
	background-color: #2979ff;
	border-color: #2979ff;
}
.checkbox-mark {
	color: #fff;
	font-size: 26rpx;
	line-height: 1;
}
.member-info {
	display: flex;
	flex-direction: column;
	gap: 4rpx;
}
.member-name {
	font-size: 28rpx;
	color: #333;
}
.member-sub {
	font-size: 22rpx;
	color: #999;
}
.modal-footer {
	display: flex;
	gap: 20rpx;
	padding: 20rpx 30rpx;
	padding-bottom: calc(20rpx + env(safe-area-inset-bottom));
	border-top: 1rpx solid #f0f0f0;
}
.modal-btn {
	flex: 1;
	margin: 0;
	height: 76rpx;
	line-height: 76rpx;
	font-size: 28rpx;
	border-radius: 38rpx;
}
.modal-btn.cancel {
	color: #666;
	background-color: #f0f2f5;
}
.modal-btn.confirm {
	color: #fff;
	background-color: #2979ff;
}
</style>
