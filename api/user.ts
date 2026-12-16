import { get, post } from '@/utils/request';

/** 登录参数 */
export interface LoginParams {
	username: string;
	password: string;
}

/** 注册参数 */
export interface RegisterParams {
	username: string;
	password: string;
	nickname: string;
	email?: string;
}

/** 用户信息 */
export interface UserInfo {
	id: string;
	username: string;
	nickname: string;
	avatar: string;
	email: string;
	phone: string;
	createdAt: string;
}

/** 登录返回值 */
export interface LoginResult {
	token: string;
	userInfo: UserInfo;
}

/**
 * 用户登录
 */
export function login(data: LoginParams): Promise<any> {
	return post<any>('/login', data, { loading: true, loadingText: '登录中...' });
}

/**
 * 用户注册
 */
export function register(data: RegisterParams): Promise<any> {
	return post<any>('/auth/register', data, { loading: true, loadingText: '注册中...' });
}

/**
 * 获取当前用户信息
 */
export function getUserInfo(data: any): Promise<any> {
	return post<any>('/getUserInfo', data);
}

/**
 * 获取当前用户菜单信息
 */
export function getUserMenus(data: any): Promise<any> {
	return post<any>('/getUserMenus', data, { loading: true, loadingText: '加载菜单种...' });
}

/**
 * 扫码登录配置
 */
export function qrCodeScan(data: any): Promise<any> {
	return post<any>('/QrCodeScan', data);
}

/**
 * 好友请求列表
 * 后端接口：POST /getRequestFriendList
 * 入参：{ userId / friendId, isAgree: 0 }
 */
export function getRequestFriendList(data: any): Promise<any> {
	return post<any>('/getRequestFriendList', data);
}

/**
 * 好友列表
 * 后端接口：POST /getFriendList
 * 入参：{ userId, isAgree: 1 }
 */
export function getFriendList(data: any): Promise<any> {
	return post<any>('/getFriendList', data);
}

/**
 * 搜索用户（用户名 / 真实姓名 / 邮箱）
 * 后端接口：POST /searchUserList
 * 入参：{ searchString }
 */
export function searchUserList(data: any): Promise<any> {
	return post<any>('/searchUserList', data);
}

/**
 * 发起好友申请
 * 后端接口：POST /addFriend
 * 入参：{ userId, friendId, isAgree: 0 }
 */
export function addFriend(data: any): Promise<any> {
	return post<any>('/addFriend', data);
}

/**
 * 处理好友申请（同意 / 拒绝）
 * 后端接口：POST /dealWithFriendRequest
 * 入参：{ userId, friendId, isAgree: 1 | 2 }
 */
export function dealWithFriendRequest(data: any): Promise<any> {
	return post<any>('/dealWithFriendRequest', data);
}
