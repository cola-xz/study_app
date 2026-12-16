import { get, post } from '@/utils/request';

/**
 * 聊天相关接口（与 web 端 /web/api 保持一致）
 */

/** 新增 / 更新消息记录 */
export function addMessageRecord(data: any): Promise<any> {
	return post<any>('/addMessageRecord', data);
}

/** 获取会话列表（包含私聊与群聊） */
export function getMessageRecord(): Promise<any> {
	return get<any>('/getMessageRecord');
}

/** 获取某个会话的历史消息列表 */
export function getMessageRecordsList(data: any): Promise<any> {
	return post<any>('/getMessageRecordsList', data);
}

/** 获取当前用户的群聊列表 */
export function getUserGroup(): Promise<any> {
	return get<any>('/getUserGroup');
}

/** 创建群聊 */
export function addGroupChat(data: any): Promise<any> {
	return post<any>('/addGroupChat', data);
}
