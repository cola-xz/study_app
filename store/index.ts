import { useUserStore } from '@/store/modules/user';
import { useSettingStore } from '@/store/modules/setting';
import { useRouterStore } from '@/store/modules/router';
import { useChatStore } from '@/store/modules/chat';

/**
 * 清空并重置 Pinia 中所有业务 store 的数据
 * 退出登录时调用，确保恢复初始状态、断开连接、停止定时器
 */
export function clearAllStores(): void {
	// 聊天模块：先断开 WebSocket，清理重连定时器与订阅，再重置状态
	try {
		const chatStore = useChatStore();
		chatStore.disconnect();
		chatStore.$reset();
	} catch (e) {
		console.warn('重置 chat store 失败', e);
	}

	try {
		useUserStore().$reset();
	} catch (e) {
		console.warn('重置 user store 失败', e);
	}

	try {
		useRouterStore().$reset();
	} catch (e) {
		console.warn('重置 router store 失败', e);
	}

	try {
		useSettingStore().$reset();
	} catch (e) {
		console.warn('重置 setting store 失败', e);
	}
}
