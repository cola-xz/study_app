import { get, post } from '@/utils/request';

/**
 * 获取小说列表
 */
export function getAllFilesByFileType(data: any): Promise<any> {
	return post<any>('/getAllFilesByFileType', data);
}

/**
 * 获取指定文件类型的记录列表
 */
export function getRecordByFileType(data: any): Promise<any> {
	return post<any>('/getRecordByFileType', data);
}

/**
 * 获取/更新用户阅读的集数
 */
export function getUserNovel(data: any): Promise<any> {
	return post<any>('/getUserNovel', data);
}

/**
 * 设置用户阅读的集数
 */
export function setUserNovel(data: any): Promise<any> {
	return post<any>('/setUserNovel', data);
}

/**
 * 获取小说集数
 */
export function getChapterInfo(data: any): Promise<any> {
	return post<any>('/getChapterInfo', data);
}

/**
 * 获取上传目录信息（树形结构）
 */
export function getUploadInfo(data: any): Promise<any> {
	return post<any>('/getUploadInfo', data);
}
