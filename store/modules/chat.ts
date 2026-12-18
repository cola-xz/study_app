import { defineStore } from 'pinia';
import {
	connect as wsConnect,
	disconnect as wsDisconnect,
	send as wsSend,
	subscribe as wsSubscribe,
	getState as wsGetState,
	StompState,
	type StompFrame,
} from '@/utils/stomp';
import { getToken } from '@/utils/request';
import {
	addMessageRecord,
	getMessageRecord,
	getMessageRecordsList,
	getUserGroup,
} from '@/api/chat';
import { getRequestFriendList } from '@/api/user';
import { useUserStore } from '@/store/modules/user';
import envConfig from '@/env/index';
import { getApiConfig, getEffectiveWsSocketUrl } from '@/utils/apiConfig';

/** 聊天消息 / 会话对象（兼容 web ChatMessage 字段） */
export interface ChatMessage {
	content?: string;
	date?: string;
	contentDate?: string;
	friendId?: string | null;
	friendInfo?: any | null;
	groupId?: string | null;
	groupName?: string | null;
	groupList?: Array<any> | null;
	isAgree?: number;
	isCreate?: number;
	isGroup?: number;
	messageId?: string | null;
	role?: string | null;
	type?: string;
	sendUserId?: string | null;
	userId?: string;
	userInfo?: any;
	[id: string]: any;
}

/** 统一的轻提示入口 */
function toast(title: string, icon: 'none' | 'success' | 'error' = 'none') {
	uni.showToast({ title, icon, duration: 2000 });
}

/** 时间格式化：当天 HH:mm，昨天「昨天 HH:mm」，更早 MM-DD HH:mm */
export function formatChatTime(input?: string): string {
	if (!input) return '';
	let d = new Date(input);
	if (isNaN(d.getTime())) {
		d = new Date(String(input).replace(/-/g, '/').replace('T', ' ').replace(/\.\d+.*$/, ''));
	}
	if (isNaN(d.getTime())) return input;
	const now = new Date();
	const pad = (n: number) => String(n).padStart(2, '0');
	const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
	if (
		d.getFullYear() === now.getFullYear() &&
		d.getMonth() === now.getMonth() &&
		d.getDate() === now.getDate()
	) {
		return hm;
	}
	const y = new Date(now.getTime() - 24 * 3600 * 1000);
	if (
		d.getFullYear() === y.getFullYear() &&
		d.getMonth() === y.getMonth() &&
		d.getDate() === y.getDate()
	) {
		return `昨天 ${hm}`;
	}
	return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${hm}`;
}

/** 生成 19 位纯数字 id（用于本地占位消息） */
function genId(): string {
	return String(Date.now()) + String(Math.floor(Math.random() * 1e6)).padStart(6, '0');
}

export const useChatStore = defineStore({
	id: 'chat',
	state: (): any => ({
		isConnected: false,
		isConnecting: false,
		messages: [] as ChatMessage[], // 当前会话的历史消息
		currentChat: {} as ChatMessage, // 当前会话
		reconnectAttempts: 0,
		maxReconnectAttempts: 5,

		friendRequestList: [] as any[], // 好友申请列表
		messageRecordList: [] as any[], // 会话列表（含群聊）
		groupList: [] as any[], // 已加入的群聊

		messageId: null as string | null, // 当前会话 messageId
		contentDate: null as string | null, // 当前会话最后一条消息时间

		_connectedOnce: false,
		_subId: '',
		_retryTimer: null as any,
		_groupSubMap: {} as Record<string, string>,
		_recordsPromise: null as Promise<void> | null,
		_lastRecordsAt: 0,
		_groupFetchPromise: null as Promise<void> | null,
		_friendRequestPromise: null as Promise<void> | null,
		_lastFriendRequestAt: 0,
	}),

	getters: {
		messageCount: (state: any): number => state.messages.length,
		lastMessage: (state: any): ChatMessage | undefined =>
			state.messages[state.messages.length - 1],
		unreadCount: (state: any): number =>
			(state.messageRecordList || []).reduce(
				(sum: number, it: any) => sum + (Number(it.unreadCount) || 0),
				0
			),
	},

	actions: {
		currentUser() {
			const userStore = useUserStore();
			const info = userStore.userInfo || {};
			return {
				id: info.id || '',
				username: info.username || '',
				realName: info.realName || '',
				avatarUrl: info.avatarUrl || '',
			};
		},

		// ==================== WebSocket ====================

		connect(chatInfo?: ChatMessage) {
			const token = getToken();
			if (!token) {
				return;
			}
			if (chatInfo) this.currentChat = chatInfo;

			// 已有活跃连接，直接复用
			if (
				this._connectedOnce &&
				(wsState() === StompState.CONNECTING || wsState() === StompState.CONNECTED)
			) {
				if (wsState() === StompState.CONNECTED && this.isConnected) {
					this.subscribeGroupChat();
				}
				return;
			}

			this.isConnecting = true;

			try {
				wsConnect({
					url: getEffectiveWsSocketUrl(getApiConfig()?.wsUrl || envConfig.wsUrl),
					headers: { Authorization: 'Bearer ' + token },
					heartbeat: 4000,
					onConnect: () => {
						this._connectedOnce = true;
						this.isConnected = true;
						this.isConnecting = false;
						this.reconnectAttempts = 0;
						if (this._retryTimer) {
							clearTimeout(this._retryTimer);
							this._retryTimer = null;
						}
						this.subscribeAll();
						this.afterReconnectSync();
					},
					onState: (s: StompState) => {
						if (s === StompState.CLOSED && this._connectedOnce) {
							this.isConnected = false;
							this.isConnecting = false;
							this.scheduleReconnect();
						}
					},
					onError: (err: any) => {
						const msg =
							err && typeof err === 'object'
								? (err as StompFrame).body || JSON.stringify(err)
								: String(err) || '聊天连接异常';
						console.error('STOMP 错误:', msg, err);
						this.isConnected = false;
						this.isConnecting = false;
					},
				});
			} catch (e) {
				this.isConnecting = false;
				this.isConnected = false;
				toast('连接聊天服务器失败');
			}
		},

		/** 建立连接后的订阅 */
		subscribeAll() {
			// 好友申请
			wsSubscribe('/user/queue/friendRequest', (frame) => {
				this.handleFriendRequestPush(frame);
			});

			// 个人消息
			this._subId = wsSubscribe('/user/queue/private', (frame) => {
				this.handlePush(frame);
			});

			// 系统通知
			wsSubscribe('/user/queue/systemNotice', (frame) => {
				this.handleSystemNotice(frame);
			});

			// 群聊
			this.subscribeGroupChat();
		},

		/** 连接成功/重连后同步未读与当前会话历史 */
		async afterReconnectSync() {
			if (this.messageId) {
				await this.setMessage(this.messageId, this.contentDate);
			}
			this.getMessageRecords().then(() => {
				this.subscribeGroupChat();
			});
		},

		/** 断线自动重连 */
		scheduleReconnect() {
			if (this._retryTimer) return;
			if (this.reconnectAttempts >= this.maxReconnectAttempts) {
				toast('聊天连接已断开，请重试');
				return;
			}
			this.reconnectAttempts++;
			const delay = 3000 * this.reconnectAttempts;
			this._retryTimer = setTimeout(() => {
				this._retryTimer = null;
				if (!this.isConnected && wsState() !== StompState.CONNECTING) {
					this.connect();
				}
			}, delay);
		},

		disconnect() {
			if (this._retryTimer) {
				clearTimeout(this._retryTimer);
				this._retryTimer = null;
			}
			wsDisconnect();
			this._connectedOnce = false;
			this.isConnected = false;
			this.isConnecting = false;
			this.reconnectAttempts = 0;
			this._subId = '';
			this._groupSubMap = {};
		},

		// ==================== 推送处理 ====================

		/** 个人消息推送 */
		handlePush(frame: StompFrame) {
			let received: ChatMessage;
			try {
				received = JSON.parse(frame.body || '{}');
			} catch (e) {
				console.error('解析私聊消息失败:', e);
				return;
			}
			if (!received) return;
			this.addMessage(received);
		},

		/** 好友申请推送 */
		async handleFriendRequestPush(frame: StompFrame) {
			let received: ChatMessage;
			try {
				received = JSON.parse(frame.body || '{}');
			} catch (e) {
				console.error('解析好友申请消息失败:', e);
				return;
			}
			if (!received) return;
			if (received.isAgree == 2) {
				toast(received.content || '', 'error');
			} else if (received.isAgree == 1) {
				const userStore = useUserStore();
				const applicant = received.userInfo || {};
				userStore.addFriendList({
					userId: received.friendId,
					friendId: applicant.id || received.userId,
					isAgree: received.isAgree,
					date: received.date,
					messageId: null,
					userInfo: received.friendInfo,
					friendInfo: applicant,
				});
				toast(received.content || '已添加好友', 'success');
				await this.setRequestFriendList();
			} else {
				toast(received.content || '收到好友申请');
				await this.setRequestFriendList();
			}
		},

		/** 系统通知（群聊成员加入等） */
		handleSystemNotice(frame: StompFrame) {
			try {
				const received = JSON.parse(frame.body || '{}');
				if (received && received.messageType === 'groupMember') {
					this.getMessageRecords();
					this.subscribeGroupChat();
				}
			} catch (e) {
				/* ignore */
			}
		},

		// ==================== 会话列表 ====================

		/** 拉取会话列表（并发去重 + 短时间节流） */
		async getMessageRecords() {
			if (this._recordsPromise) {
				return this._recordsPromise;
			}
			if (Date.now() - this._lastRecordsAt < 300) {
				return;
			}
			this._recordsPromise = (async () => {
				try {
					const res: any = await getMessageRecord();
					if (res && res.code == 200) {
						const userStore = useUserStore();
						this.messageRecordList = res.data.filter((item: any) => {
							if (item.type == null) {
								return false;
							} else if (item.type === 'blank') {
								if (item.sendUserId === userStore.userInfo.id) {
									return true;
								} else {
									return false;
								}
							} else {
								return true;
							}
						}) || [];
						this._lastRecordsAt = Date.now();
					}
				} catch (e) {
					console.error('获取消息列表失败:', e);
				} finally {
					this._recordsPromise = null;
				}
			})();
			return this._recordsPromise;
		},

		/** 更新会话列表中的最后一条消息预览 */
		updateMessageRecordPreview(received: ChatMessage) {
			const messageId = received.messageId;
			if (!messageId) return;
			const idx = this.messageRecordList.findIndex(
				(it: any) => it.messageId === messageId
			);
			if (idx === -1) return;
			const item = this.messageRecordList[idx];
			item.content = received.content;
			item.date = received.date;
			item.type = received.type || 'text';
			if (this.messageId !== messageId) {
				item.unreadCount = (item.unreadCount || 0) + 1;
			}
			// 置顶
			this.messageRecordList.splice(idx, 1);
			this.messageRecordList.unshift(item);
		},

		/** 清空某个会话的未读数 */
		clearUnread(messageId: string) {
			const idx = this.messageRecordList.findIndex(
				(it: any) => it.messageId === messageId
			);
			if (idx !== -1) this.messageRecordList[idx].unreadCount = 0;
		},

		// ==================== 好友申请 ====================

		async setRequestFriendList() {
			const info = this.currentUser();
			if (!info.id) return;
			if (this._friendRequestPromise) return this._friendRequestPromise;
			if (Date.now() - this._lastFriendRequestAt < 300) return;
			this._friendRequestPromise = (async () => {
				try {
					const res: any = await getRequestFriendList({
						friendId: info.id,
						isAgree: 0,
					});
					if (res && res.code == 200) {
						this.friendRequestList = (res.data || []).map((item: any) => {
							const { id, messageId, ...other } = item;
							return other;
						});
						this._lastFriendRequestAt = Date.now();
					}
				} catch (e) {
					console.error('获取好友申请列表失败:', e);
				} finally {
					this._friendRequestPromise = null;
				}
			})();
			return this._friendRequestPromise;
		},

		removeFriendRequest(userId: string, friendId: string) {
			this.friendRequestList = this.friendRequestList.filter(
				(item: any) => !(item.userId === userId && item.friendId === friendId)
			);
		},

		/** 发送好友申请处理结果（同意/拒绝） */
		sendFriendRequest(
			userInfo: any,
			friendInfo: any,
			isAgree: number,
			content: string
		): boolean {
			if (!this.isConnected) {
				toast('未连接到聊天服务器');
				return false;
			}
			try {
				wsSend(`/app/chat.friendRequest/${friendInfo.username}`, {
					content,
					friendInfo,
					userInfo,
					isAgree,
				});
				return true;
			} catch (e) {
				console.error('发送好友请求失败:', e);
				toast('发送好友请求失败');
				return false;
			}
		},

		// ==================== 历史消息 ====================

		/** 设置当前会话并加载历史消息 */
		async setMessage(messageId: string | null, contentDate?: string | null) {
			this.messageId = messageId;
			this.contentDate = contentDate || null;
			if (messageId) {
				this.clearUnread(messageId);
				const res: any = await getMessageRecordsList({ id: messageId });
				if (res && res.code == 200) {
					this.messages = res.data || [];
				} else {
					this.messages = [];
				}
			} else {
				this.messages = [];
			}
		},

		/** 收到新消息：若属于当前会话则插入消息列表，同时刷新会话预览 */
		addMessage(chatMessage: ChatMessage) {
			if (!chatMessage) return;
			// 过滤正在输入等系统类消息
			if (chatMessage.type === 'blank') return;

			if (
				chatMessage.messageId &&
				this.messageId &&
				chatMessage.messageId === this.messageId
			) {
				this.messages.push({
					content: chatMessage.content,
					contentDate: chatMessage.date || chatMessage.contentDate,
					date: chatMessage.date || chatMessage.contentDate,
					id: chatMessage.userId,
					type: 'text',
					userId: chatMessage.userId,
					userInfo: chatMessage.userInfo,
				});
			}
			this.updateMessageRecordPreview(chatMessage);
		},

		// ==================== 发送消息 ====================

		/** 发送消息（私聊 / 群聊） */
		async sendMessage(chatInfo: ChatMessage, content: string): Promise<boolean> {
			if (!chatInfo || !content.trim()) return false;

			const my = this.currentUser();
			const payload: ChatMessage = { ...chatInfo };
			payload.content = content;
			payload.userInfo = payload.userInfo || {
				id: my.id,
				username: my.username,
				realName: my.realName,
				avatarUrl: my.avatarUrl,
			};
			payload.userId = my.id;
			payload.sendUserId = my.id;
			// payload.date = nowStr();

			let flag = false;
			if (payload.isGroup === 1 || (payload.isGroup as any) === true) {
				flag = this.sendGroupMessage(payload);
			} else {
				flag = this.sendPrivateMessage(payload);
			}

			if (flag) {
				this.updateMessageRecordPreview({
					messageId: chatInfo.messageId || '',
					content,
					date: nowStr(),
					type: 'text',
				});
				// 写入后端消息记录
				this.saveMessageRecord(chatInfo, content);
			}
			return flag;
		},

		/** 发送私聊消息 */
		sendPrivateMessage(chatMessage: ChatMessage): boolean {
			if (!this.isConnected) {
				toast('未连接到聊天服务器');
				return false;
			}
			if (!chatMessage.content || !chatMessage.content.trim()) return false;
			const target = chatMessage.friendInfo?.username;
			if (!target) {
				toast('聊天对象信息缺失');
				return false;
			}
			try {
				wsSend(`/app/chat.private/${target}`, chatMessage);
				return true;
			} catch (e) {
				console.error('发送私聊消息失败:', e);
				toast('发送私聊消息失败');
				return false;
			}
		},

		/** 发送群聊消息 */
		sendGroupMessage(chatMessage: ChatMessage): boolean {
			if (!this.isConnected) {
				toast('未连接到聊天服务器');
				return false;
			}
			if (!chatMessage.content || !chatMessage.content.trim()) return false;
			if (!chatMessage.groupId) {
				toast('群聊信息缺失');
				return false;
			}
			try {
				wsSend(`/app/chat.group/${chatMessage.groupId}`, chatMessage);
				return true;
			} catch (e) {
				console.error('发送群聊消息失败:', e);
				toast('发送群聊消息失败');
				return false;
			}
		},

		/** 发送后落库 */
		async saveMessageRecord(chatInfo: ChatMessage, content: string) {
			if (!chatInfo.messageId) return;
			try {
				await addMessageRecord({
					id: chatInfo.messageId,
					type: 'text',
					userId: chatInfo.userId,
					content,
				});
			} catch (e) {
				console.error('保存消息记录失败:', e);
			}
		},

		// ==================== 群聊 ====================

		/** 拉取群聊列表（并发去重） */
		async fetchUserGroup() {
			if (this._groupFetchPromise) return this._groupFetchPromise;
			this._groupFetchPromise = (async () => {
				try {
					const res: any = await getUserGroup();
					if (res && res.code == 200) {
						this.groupList = res.data || [];
					}
				} catch (e) {
					console.error('获取群聊列表失败:', e);
				} finally {
					this._groupFetchPromise = null;
				}
			})();
			return this._groupFetchPromise;
		},

		/** 订阅群聊消息 */
		async subscribeGroupChat() {
			if (!this.isConnected) return;
			if (!this.groupList.length) {
				if (!this._groupFetchPromise) {
					this._groupFetchPromise = this.fetchUserGroup();
				}
				await this._groupFetchPromise;
				if (!this.groupList.length) return;
			}
			this.groupList.forEach((item: any) => {
				const gid = String(item.groupId || '');
				if (!gid || this._groupSubMap[gid]) return;
				const subId = wsSubscribe(`/topic/group/${gid}`, (frame) => {
					let received: ChatMessage;
					try {
						received = JSON.parse(frame.body || '{}');
					} catch (e) {
						console.error('解析群聊消息失败:', e);
						return;
					}
					if (!received) return;
					this.addMessage({ ...received, messageId: received.messageId || item.messageId });
				});
				if (subId) this._groupSubMap[gid] = subId;
			});
		},
	},
});

function wsState(): StompState {
	return wsGetState();
}

function nowStr(): string {
	const d = new Date();
	const pad = (n: number) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
		d.getHours()
	)}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
