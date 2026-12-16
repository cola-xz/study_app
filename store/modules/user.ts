import { defineStore } from 'pinia';
import { login, getUserInfo, getFriendList } from '@/api/user';
import { useSettingStore } from '@/store/modules/setting';
import { useRouterStore } from '@/store/modules/router';
import { setToken, getToken } from '@/utils/request';
import { ROUTES, router } from '@/utils/router';
import { clearLoginState } from '@/utils/request';

export const useUserStore = defineStore({
	id: 'user',
	state: (): any => ({
		userInfo: null,
		friendList: [],
	}),

	getters: {
		// 获取用户信息
		getUserInfo(): Object {
			return this.userInfo || ({} as Object);
		},
	},

	actions: {
		// 设置用户信息
		setUserInfo(userInfo: Object) {
			this.userInfo = userInfo;
		},

		// 设置好友列表（与 Web 端一致；list 可以是数组，也兼容 Web 端无参调用自动拉取）
		async setFriendList(list?: any[]) {
			if (Array.isArray(list)) {
				this.friendList = list;
				return;
			}
			const uid = this.userInfo?.id;
			if (!uid) {
				this.friendList = [];
				return;
			}
			const res: any = await getFriendList({ userId: uid, isAgree: 1 });
			if (res && res.code == 200) {
				this.friendList = (res.data || []).map((item: any) => {
					const friendInfo = item.friendInfo || item.receiveUserInfo || {};
					const { id, ...otherItem } = item;
					const messageId = item.messageId || friendInfo.messageId || null;
					if (messageId) friendInfo.messageId = messageId;
					return {
						...otherItem,
						messageId,
						friendId: item.friendId || friendInfo.id || '',
						friendInfo,
					};
				});
			}
		},

		// 新增一位好友（去重，按 friendId）
		addFriendList(friend: any) {
			if (!friend) return;
			const fid = friend.friendId ?? friend.friendInfo?.id ?? friend.userId;
			const list = this.friendList || [];
			const exists = list.some(
				(it: any) =>
					String(it.friendId ?? it.friendInfo?.id ?? it.userId) === String(fid)
			);
			if (!exists) {
				this.friendList = [friend, ...list];
			}
		},

		// 模拟登录
		async login(loginParams: { username: string; password: string }) {
			try {
				// 这里应该是调用实际的登录API
				const { username, password } = loginParams;
				let params: any = {};
				params['username'] = username;
				params['password'] = password;
				// 示例API调用：
				const response = await login(params);
				const { token } = response.data;

				// 设置token和用户信息
				setToken(token);
				let homePath: string | null = await this.fetchUserInfo(); // 获取用户信息并设置到store

				// 登录成功，返回true
				return homePath;
			} catch (error) {
				throw new Error('登录失败');
			}
		},

		// 模拟获取用户信息
		async fetchUserInfo() {
			try {
				let token = getToken();
				if (!token) {
					return router.to(ROUTES.login);
				}

				// 这里应该是调用获取用户信息的API
				const response = await getUserInfo({
					clientType: 'app',
				});
				const userInfo = response.data;

				const settingStore = useSettingStore();
				settingStore.setTheme('style', response.data.theme);

				// 留存用户信息到store
				this.setUserInfo(userInfo);

				// 是否加载了动态路由
				const routerStore = useRouterStore();
				await routerStore.generateRoutes();

				// 移动端大屏
				return '/pages/home/home';
			} catch (error) {
				throw error;
			}
		},

		// 模拟登出
		async logout() {
			try {
				// 清除本地存储
				this.userInfo = null;

				const routerStore = useRouterStore();
				routerStore.resetRoutes();

				// 跳转到登录页
				clearLoginState();

				uni.reLaunch({ url: ROUTES.login });

				return uni.showToast({ title: '登出成功', icon: 'none' });
			} catch (error) {
				throw new Error('登出失败');
			}
		},
	},
});
