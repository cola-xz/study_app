/**
 * 接口地址运行时配置（管理员特殊页面保存，存 localStorage）
 * 仅当存在这些配置时才覆盖默认 envConfig 地址，普通用户无影响
 */
export interface ApiServerConfig {
	baseUrl: string;
	wsUrl: string;
}

/** 本地存储 key */
export const API_CONFIG_STORAGE_KEY = 'study_app_api_config';

/** 管理员特殊登录账号 */
export const ADMIN_USERNAME = 'administrator';
export const ADMIN_PASSWORD = 'administrator-env';

/** 接口地址固定后缀 */
export const API_SUFFIX = '/web/api';

/**
 * 获取实际请求使用的基础地址
 * 已保存配置时在主机地址末尾自动补 /web/api（已包含则不重复追加）
 */
export function getEffectiveBaseUrl(fallback: string): string {
	const config = getApiConfig();
	if (!config) return fallback;
	const host = config.baseUrl.replace(/\/+$/, '').replace(/\/web\/api$/, '');
	return host + API_SUFFIX;
}

/**
 * 获取实际 WebSocket 地址（可传入完整或主机地址）
 */
export function getEffectiveWsSocketUrl(rawUrl: string): string {
	const raw = (rawUrl || '').trim().replace(/\/+$/, '');
	if (!raw) return '';
	if (/\/ws\/chat$/i.test(raw)) return raw;
	if (/\/ws$/i.test(raw)) return raw + '/chat';
	return raw + '/ws/chat';
}

/** 是否支持浏览器 localStorage */
function hasLocalStorage(): boolean {
	try {
		return typeof localStorage !== 'undefined' && !!localStorage;
	} catch (e) {
		return false;
	}
}

/**
 * 读取已保存的接口配置
 */
export function getApiConfig(): ApiServerConfig | null {
	try {
		const raw = hasLocalStorage()
			? localStorage.getItem(API_CONFIG_STORAGE_KEY)
			: uni.getStorageSync(API_CONFIG_STORAGE_KEY);
		if (!raw) return null;
		const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
		if (!data || !data.baseUrl || !data.wsUrl) return null;
		return { baseUrl: data.baseUrl, wsUrl: data.wsUrl };
	} catch (e) {
		return null;
	}
}

/**
 * 保存接口配置
 */
export function setApiConfig(config: ApiServerConfig): void {
	const value = JSON.stringify(config);
	if (hasLocalStorage()) {
		localStorage.setItem(API_CONFIG_STORAGE_KEY, value);
	} else {
		uni.setStorageSync(API_CONFIG_STORAGE_KEY, value);
	}
}

/**
 * 清除接口配置（恢复默认）
 */
export function clearApiConfig(): void {
	if (hasLocalStorage()) {
		localStorage.removeItem(API_CONFIG_STORAGE_KEY);
	} else {
		uni.removeStorageSync(API_CONFIG_STORAGE_KEY);
	}
}

/**
 * 是否为管理员特殊登录
 */
export function isAdminLogin(username: string, password: string): boolean {
	return username === ADMIN_USERNAME && password === ADMIN_PASSWORD;
}
