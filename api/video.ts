import { post } from '@/utils/request';
import envConfig from '@/env/index';
import { getEffectiveBaseUrl } from '@/utils/apiConfig';

/**
 * 获取指定文件类型的目录树（与 Web 端 getFileTypeRecordList 对应）
 * 返回 data 为目录树节点数组，节点字段：path / name / type / fileChildren
 */
export function getFileTypeRecordList(data: any): Promise<any> {
	return post<any>('/getFileTypeRecordList', data);
}

/**
 * 获取视频文件的可播放地址（与 Web 端 getVideoFile 对应）
 */
export function getVideoFile({ fileUrl, fileType }: { fileUrl: string; fileType: string }) {
	const token = uni.getStorageSync('study_app_token') || '';
	const baseUrl = getEffectiveBaseUrl(envConfig.baseUrl);
	return `${baseUrl}/videoStream${fileUrl}?token=${token}&fileType=${fileType}`;
}
