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

		<!-- 文件详情弹窗（自定义遮罩，避免原生 video 与 uni-popup 层级/动画不同步） -->
		<view v-if="popupVisible" class="popup-mask" @click="closePopup">
			<view v-if="popupSelected" class="popup-panel" @click.stop>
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
							id="videoPlayer"
							class="player-video"
							:src="videoUrl"
							:autoplay="false"
							:show-center-play-btn="true"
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
		</view>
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
const popupVisible = ref(false);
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
	if (popupVisible.value && popupSelected.value?.id === item.id) {
		closePopup();
		return;
	}
	stopVideo();
	activeId.value = item.id;
	popupSelected.value = item;
	popupVisible.value = true;
	videoUrl.value = '';
	playerError.value = false;
	nextTick(() => {
		initPlayer();
	});
}

function closePopup() {
	stopVideo();
	popupVisible.value = false;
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
	padding: 20rpx 24rpx 24rpx;
	box-sizing: border-box;
	background: #eff2f8;
}

/* 目录树面板 */
.tree-panel {
	width: 100%;
	height: 100%;
	display: flex;
	flex-direction: column;
	background-color: #ffffff;
	border-radius: 28rpx;
	box-shadow: 0 8rpx 32rpx rgba(31, 45, 89, 0.06);
	overflow: hidden;
}

.panel-head {
	padding: 28rpx 30rpx 22rpx;
	display: flex;
	flex-direction: column;
	gap: 8rpx;
	border-bottom: 1rpx solid #eef0f5;
	flex-shrink: 0;
}

.panel-title-row {
	display: flex;
	align-items: center;
	gap: 12rpx;
}

.panel-title-dot {
	width: 8rpx;
	height: 28rpx;
	border-radius: 8rpx;
	background: linear-gradient(180deg, #4b7aff 0%, #7aa2ff 100%);
}

.panel-title {
	font-size: 32rpx;
	font-weight: 700;
	color: #1a1f36;
}

.panel-sub {
	font-size: 22rpx;
	color: #9aa0b4;
	padding-left: 20rpx;
}

.tree-scroll {
	flex: 1;
	height: 0;
	padding: 12rpx 8rpx 16rpx;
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
	padding: 14rpx 44rpx;
	font-size: 26rpx;
	color: #ffffff;
	background: linear-gradient(135deg, #4b7aff 0%, #6f93ff 100%);
	border-radius: 32rpx;
	box-shadow: 0 6rpx 18rpx rgba(75, 122, 255, 0.28);
}

.empty-action:active {
	opacity: 0.85;
}

/* ===== 文件详情弹窗 ===== */
.popup-mask {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	z-index: 2000;
	display: flex;
	align-items: center;
	justify-content: center;
	background-color: rgba(0, 0, 0, 0.45);
}

.popup-panel {
	width: 640rpx;
	max-height: 82vh;
	display: flex;
	flex-direction: column;
	background-color: #ffffff;
	border-radius: 32rpx;
	box-shadow: 0 24rpx 60rpx rgba(15, 23, 42, 0.28);
	overflow: hidden;
}

.popup-head {
	position: relative;
	padding: 30rpx 34rpx 24rpx;
	display: flex;
	flex-direction: column;
	gap: 8rpx;
	border-bottom: 1rpx solid #eef0f5;
	flex-shrink: 0;
	background: linear-gradient(180deg, #f8faff 0%, #ffffff 100%);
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
	top: 24rpx;
	right: 24rpx;
	width: 56rpx;
	height: 56rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 28rpx;
	color: #7a8199;
	background-color: #eef1f7;
	border-radius: 50%;
	cursor: pointer;
	transition: background-color 0.2s ease;
}

.popup-close:active {
	background-color: #dfe4ee;
}

.popup-body {
	flex: 1;
	min-height: 0;
	overflow-y: auto;
}

.popup-detail {
	margin: 24rpx 24rpx 16rpx;
	padding: 26rpx 30rpx;
	background-color: #f7f9fd;
	border-radius: 20rpx;
	border: 1rpx solid #edf1f9;
	display: flex;
	flex-direction: column;
	gap: 18rpx;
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
