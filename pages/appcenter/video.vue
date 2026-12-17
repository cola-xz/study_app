<template>
	<app-layout>
		<template #['nav-left']>
			<view class="nav-back" @click="handleBack">
				<uni-icons type="left" size="26" color="#333"></uni-icons>
			</view>
		</template>
		<view class="page">
			<view class="video-container">
				<!-- 左侧：目录浏览 -->
				<view class="tree-panel">
					<view class="panel-head">
						<view class="panel-title-row">
							<view class="panel-title-dot"></view>
							<text class="panel-title">视频目录</text>
						</view>
						<text class="panel-sub"
							>{{ dirCount }} 个目录 · {{ videoCount }} 个视频</text
						>
					</view>
					<scroll-view scroll-y class="tree-scroll" :show-scrollbar="false">
						<view v-if="listLoading" class="list-empty">
							<text class="empty-text">加载中...</text>
						</view>
						<view v-else-if="hasError" class="list-empty">
							<text class="empty-text">加载失败</text>
							<view class="empty-action" @click="loadVideoList()">点击重试</view>
						</view>
						<view v-else-if="tree.length === 0" class="list-empty">
							<text class="empty-text">暂无目录</text>
						</view>
						<template v-else>
							<view v-for="node in tree" :key="node.path" class="tree-node">
								<tree-node
									:node="node"
									:depth="0"
									:active-id="activeId"
									@toggle="toggleNode"
									@select="handleNodeSelect"
								/>
							</view>
						</template>
					</scroll-view>
				</view>
			</view>
		</view>

		<!-- 文件详情弹窗 -->
		<uni-popup ref="detailPopup" type="center" :is-mask-click="true">
			<view v-if="popupSelected" class="popup-panel">
				<view class="popup-head">
					<view class="popup-title-row">
						<view class="popup-folder-icon">🎬</view>
						<text class="popup-title">{{
							popupSelected.name || displayName(popupSelected.raw)
						}}</text>
					</view>
					<text class="popup-sub">{{
						popupSelected.displayPath || displayRawPath(popupSelected.raw)
					}}</text>
					<view class="popup-close" @click="closePopup">✕</view>
				</view>

				<view class="popup-body">
					<view v-if="videoUrl" class="player-wrap">
						<video
							:id="'videoPlayer'"
							class="player-video"
							:src="videoUrl"
							:show-center-play-btn="false"
							controls
							@error="handlePlayerError"
							@play="resolveVideoContext"
						></video>
					</view>
					<view v-if="playerError" class="player-error">
						<text class="player-error-text">视频加载失败，请检查地址或网络后重试</text>
					</view>

					<view class="popup-detail">
						<view class="popup-detail-row">
							<text class="popup-detail-label">文件名</text>
							<text class="popup-detail-value">{{
								displayName(popupSelected.raw)
							}}</text>
						</view>
						<view class="popup-detail-row">
							<text class="popup-detail-label">文件格式</text>
							<text class="popup-detail-value">{{
								formatType(popupSelected.raw)
							}}</text>
						</view>
						<view v-if="popupSelected.raw.fileDesc" class="popup-detail-row">
							<text class="popup-detail-label">简介</text>
							<text class="popup-detail-value">{{ popupSelected.raw.fileDesc }}</text>
						</view>
					</view>
				</view>
			</view>
		</uni-popup>
	</app-layout>
</template>

<script lang="ts" setup>
import { ref, computed, reactive, onMounted, nextTick } from 'vue';
import { getFileTypeRecordList, getVideoFile } from '@/api/video';
import TreeNode from './components/tree-node.vue';

interface VideoApiNode {
	/** 节点完整相对路径，如 /uploads/video/xxx.mp4 */
	path: string;
	/** 节点名称（文件含后缀） */
	name: string;
	/** 节点类型：fileFolder 为目录，其余为文件 */
	type?: string;
	fileDesc?: string;
	fileChildren?: VideoApiNode[];
	[key: string]: any;
}

type TreeNodeData = {
	id: string;
	name: string;
	raw: VideoApiNode;
	isDir: boolean;
	level: number;
	expanded: boolean;
	path: string;
	/** 目录链上的 name 拼成的显示路径，如 /演唱会/邓紫棋 */
	displayPath: string;
	children: TreeNodeData[];
};

const fileType = 'video';

const listLoading = ref(false);
const hasError = ref(false);

// 视频播放状态
const videoUrl = ref('');
const playerError = ref(false);
const videoContext = ref<any>(null);

// 弹窗状态
const detailPopup = ref<any>(null);
const activeId = ref('');
const popupSelected = ref<TreeNodeData | null>(null);

const tree = ref<TreeNodeData[]>([]);

const videoCount = computed(() => {
	let count = 0;
	const walk = (nodes: TreeNodeData[]) => {
		for (const n of nodes) {
			if (n.isDir) walk(n.children);
			else count++;
		}
	};
	walk(tree.value);
	return count;
});

const dirCount = computed(() => {
	let count = 0;
	const walk = (nodes: TreeNodeData[]) => {
		for (const n of nodes) {
			if (n.isDir) {
				count++;
				walk(n.children);
			}
		}
	};
	walk(tree.value);
	return count;
});

/**
 * 把接口返回的目录树转换为递归组件所需的节点结构：
 * 目录节点 type === 'fileFolder'，其余按文件处理。
 */
function normalizeNodes(nodes: VideoApiNode[], level: number, parentPath: string): TreeNodeData[] {
	const result: TreeNodeData[] = [];
	for (const raw of nodes || []) {
		const isDir = raw.type === 'fileFolder';
		const path = raw.path || '';
		const id = path || `${parentPath}/${raw.name || ''}`;
		const displayPath = parentPath + '/' + (raw.name || '');
		const node: TreeNodeData = reactive({
			id,
			name: raw.name || (isDir ? '未命名目录' : '未命名视频'),
			raw,
			isDir,
			level,
			expanded: true,
			path,
			displayPath,
			children: [],
		});
		if (isDir) {
			node.children = normalizeNodes(raw.fileChildren || [], level + 1, displayPath);
		}
		result.push(node);
	}
	return result;
}

function displayName(item: VideoApiNode): string {
	return item.name || '未命名视频';
}

/**
 * 文件后缀（不含点），无后缀时返回空串
 */
function fileSuffix(item: VideoApiNode): string {
	const name = item.name || '';
	const index = name.lastIndexOf('.');
	return index > -1 ? name.slice(index + 1) : '';
}

function formatType(item: VideoApiNode): string {
	const suffix = fileSuffix(item).toUpperCase();
	return suffix ? `${suffix} 视频` : '视频';
}

function displayRawPath(item: VideoApiNode): string {
	return item.path || '/';
}

function toggleNode(node: TreeNodeData) {
	node.expanded = !node.expanded;
}

function stopVideo() {
	if (videoContext.value) {
		videoContext.value.stop();
		videoContext.value = null;
	}
}

/**
 * 点击节点：目录仅展开/收起；文件弹出详情并默认加载视频
 */
function handleNodeSelect(item: TreeNodeData) {
	if (item.isDir) {
		return;
	}
	if (!item.raw) return;
	stopVideo();
	activeId.value = item.id;
	popupSelected.value = item;
	videoUrl.value = '';
	playerError.value = false;
	if (detailPopup.value) {
		detailPopup.value.open('center');
	}
	initPlayer();
}

function closePopup() {
	if (detailPopup.value) {
		detailPopup.value.close();
	}
	stopVideo();
	popupSelected.value = null;
	videoUrl.value = '';
	playerError.value = false;
}

function handlePlayerError(e: any) {
	playerError.value = true;
	console.error('视频播放失败:', e?.detail || e);
}

function resolveVideoContext() {
	videoContext.value = uni.createVideoContext('videoPlayer');
}

function initPlayer() {
	if (!popupSelected.value || !popupSelected.value.raw) return;

	stopVideo();
	playerError.value = false;
	videoUrl.value = getVideoFile({
		fileUrl: popupSelected.value.raw.path,
		fileType,
	});
	nextTick(() => {
		resolveVideoContext();
		if (videoContext.value) {
			videoContext.value.pause();
			videoContext.value.seek(0);
		}
	});
}

async function loadVideoList() {
	listLoading.value = true;
	hasError.value = false;
	try {
		const res = await getFileTypeRecordList({ fileType });
		tree.value = res.code === 200 ? normalizeNodes(res.data || [], 0, '') : [];
	} catch (error) {
		console.error('获取视频信息失败:', error);
		hasError.value = true;
		tree.value = [];
	}
	listLoading.value = false;
}

onMounted(() => {
	loadVideoList();
});

function handleBack() {
	uni.navigateTo({
		url: '/pages/appcenter/appcenter',
	});
}
</script>

<style scoped>
.page {
	width: 100%;
	height: 100%;
}

.video-container {
	width: 100%;
	height: 100%;
	padding: 20rpx;
	box-sizing: border-box;
	background: #f5f6fa;
}

/* 目录树面板 */
.tree-panel {
	width: 100%;
	height: 100%;
	display: flex;
	flex-direction: column;
	background-color: #ffffff;
	border-radius: 24rpx;
	box-shadow: 0 6rpx 24rpx rgba(31, 58, 147, 0.06);
	overflow: hidden;
}

.panel-head {
	padding: 24rpx 28rpx 18rpx;
	display: flex;
	flex-direction: column;
	gap: 6rpx;
	border-bottom: 1rpx solid #f0f2f8;
	flex-shrink: 0;
}

.panel-title-row {
	display: flex;
	align-items: center;
	gap: 12rpx;
}

.panel-title-dot {
	width: 10rpx;
	height: 10rpx;
	border-radius: 50%;
	background-color: #4b7aff;
}

.panel-title {
	font-size: 30rpx;
	font-weight: 600;
	color: #1f2329;
}

.panel-sub {
	font-size: 22rpx;
	color: #9aa0b4;
	padding-left: 22rpx;
}

.tree-scroll {
	flex: 1;
	height: 0;
	padding: 8rpx 4rpx;
	box-sizing: border-box;
}

.tree-node {
	width: 100%;
}

/* 空/加载 */
.list-empty {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 20rpx;
	padding: 60rpx 24rpx;
}

.empty-text {
	font-size: 26rpx;
	color: #9aa0b4;
}

.empty-action {
	padding: 12rpx 36rpx;
	font-size: 26rpx;
	color: #4b7aff;
	background-color: #edf3ff;
	border-radius: 32rpx;
}

/* ===== 文件详情弹窗 ===== */
.popup-panel {
	width: 620rpx;
	max-height: 80vh;
	display: flex;
	flex-direction: column;
	background-color: #ffffff;
	border-radius: 24rpx;
	overflow: hidden;
}

.popup-head {
	position: relative;
	padding: 28rpx 32rpx 20rpx;
	display: flex;
	flex-direction: column;
	gap: 6rpx;
	border-bottom: 1rpx solid #f0f2f8;
	flex-shrink: 0;
	background-color: #ffffff;
}

.popup-title-row {
	display: flex;
	align-items: center;
	gap: 14rpx;
	padding-right: 40rpx;
}

.popup-folder-icon {
	font-size: 36rpx;
	flex-shrink: 0;
}

.popup-title {
	font-size: 32rpx;
	font-weight: 600;
	color: #1f2329;
	word-break: break-all;
}

.popup-sub {
	font-size: 22rpx;
	color: #9aa0b4;
	padding-left: 50rpx;
}

.popup-close {
	position: absolute;
	top: 20rpx;
	right: 20rpx;
	width: 52rpx;
	height: 52rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 30rpx;
	color: #8a90a5;
	background-color: #f0f2f8;
	border-radius: 50%;
	cursor: pointer;
}

.popup-body {
	flex: 1;
	min-height: 0;
	overflow-y: auto;
}

.popup-detail {
	margin: 24rpx 24rpx 16rpx;
	padding: 24rpx 28rpx;
	background-color: #f8f9fd;
	border-radius: 20rpx;
	display: flex;
	flex-direction: column;
	gap: 16rpx;
	flex-shrink: 0;
}

/* ===== 视频播放器 ===== */
.player-wrap {
	margin: 24rpx 24rpx 0;
	border-radius: 20rpx;
	overflow: hidden;
	background-color: #000;
	flex-shrink: 0;
}

.player-video {
	width: 100%;
	height: 340rpx;
}

.player-error {
	margin: 24rpx 24rpx 0;
	padding: 20rpx 24rpx;
	border-radius: 16rpx;
	background-color: #fff3f3;
	display: flex;
	align-items: center;
	justify-content: center;
	flex-shrink: 0;
}

.player-error-text {
	font-size: 26rpx;
	color: #e05151;
}

.popup-detail-row {
	display: flex;
	gap: 14rpx;
}

.popup-detail-label {
	flex-shrink: 0;
	font-size: 24rpx;
	color: #8a90a5;
	width: 110rpx;
}

.popup-detail-value {
	flex: 1;
	min-width: 0;
	font-size: 26rpx;
	color: #303640;
	word-break: break-all;
	line-height: 1.5;
}

</style>
