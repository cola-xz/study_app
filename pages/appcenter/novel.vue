<template>
	<app-layout :hideTabBar="true">
		<template #['nav-left']>
			<view class="nav-back" @click="handleBack">
				<uni-icons type="left" size="26" color="#333"></uni-icons>
			</view>
		</template>
		<view class="page">
			<view class="novel-container">
				<!-- 左侧：小说列表 -->
				<view class="novel-panel">
					<view class="panel-head">
						<view class="panel-title-row">
							<view class="panel-title-dot"></view>
							<text class="panel-title">小说目录</text>
						</view>
						<text class="panel-sub">{{ bookList.length }} 部小说</text>
					</view>
					<scroll-view scroll-y class="novel-scroll" :show-scrollbar="false">
						<uni-load-more
							v-if="listLoading && bookList.length === 0"
							status="loading"
							:content-text="loadMoreText"
						/>
						<view v-else-if="hasError && bookList.length === 0" class="list-empty">
							<view class="empty-action" @click="getNovelList(true)">点击重试</view>
						</view>
						<view v-else-if="bookList.length === 0" class="list-empty">
							<uni-icons type="book" size="44" color="#c5ccdb"></uni-icons>
							<text class="empty-text">暂无小说</text>
						</view>
						<uni-list v-else :border="false" class="novel-list">
							<uni-list-item
								v-for="book in bookList"
								:key="book.id"
								clickable
								:show-arrow="false"
								@click="handleSelectBook(book)"
							>
								<template #body>
									<view
										class="book-item"
										:class="{ 'book-item-active': isActiveBook(book) }"
									>
										<view class="book-icon">📖</view>
										<view class="book-info">
											<text class="book-name">{{ bookName(book) }}</text>
											<uni-tag
												:type="isActiveBook(book) ? 'primary' : 'default'"
												:text="fileSuffixLabel(book.fileSuffix)"
												:inverted="!isActiveBook(book)"
												size="small"
												:circle="true"
											/>
										</view>
									</view>
								</template>
							</uni-list-item>
						</uni-list>
					</scroll-view>
				</view>

				<view class="gap"></view>

				<!-- 右侧：对应小说章节列表 -->
				<view class="episode-panel">
					<view class="panel-head">
						<view class="panel-title-row">
							<view class="panel-title-dot"></view>
							<text class="panel-title">章节目录</text>
						</view>
						<text class="panel-sub panel-sub-ellipsis">
							<text v-if="activeNovel">{{ bookName(activeNovel) }}</text>
							<text v-else>请选择左侧小说</text>
						</text>
					</view>
					<view v-if="chapterOptions.length > 1" class="episode-toolbar">
						<text class="toolbar-label">章节分页</text>
						<picker
							class="toolbar-picker"
							mode="selector"
							:range="chapterOptions"
							range-key="label"
							:value="currentChapterPage"
							@change="onPagePickerChange"
						>
							<view class="page-select">
								<text class="page-select-text">{{ currentPageLabel }}</text>
								<uni-icons type="bottom" size="14" color="#4b7aff"></uni-icons>
							</view>
						</picker>
					</view>
					<scroll-view
						scroll-y
						class="episode-scroll"
						:show-scrollbar="false"
						:scroll-into-view="chapterScrollTarget"
						scroll-with-animation
					>
						<uni-load-more
							v-if="chapterLoading"
							status="loading"
							:content-text="loadMoreText"
						/>
						<view v-else-if="!activeNovel" class="list-empty">
							<uni-icons type="book" size="44" color="#c5ccdb"></uni-icons>
							<text class="empty-text">请选择左侧小说</text>
						</view>
						<view v-else-if="sourceChapterList.length === 0" class="list-empty">
							<uni-icons type="info" size="44" color="#c5ccdb"></uni-icons>
							<text class="empty-text">暂无章节</text>
						</view>
						<uni-list v-else :border="false" class="episode-list">
							<uni-list-item
								v-for="(episode, index) in displayChapterList"
								:key="displayStart + index"
								clickable
								:show-arrow="false"
								@click="handleSelectEpisode(displayStart + index, episode)"
							>
								<template #body>
									<view
										:id="`ep-${displayStart + index}`"
										class="episode-item"
										:class="{
											'episode-item-active':
												currentEpisodeIndex === displayStart + index,
										}"
									>
										<text class="episode-num">{{
											getChapterNo(displayStart + index)
										}}</text>
										<text class="episode-title">{{
											getChapterTitle(episode)
										}}</text>
									</view>
								</template>
							</uni-list-item>
						</uni-list>
					</scroll-view>
				</view>
			</view>
		</view>

		<!-- 全屏阅读遮罩 -->
		<view v-if="readerVisible" class="reader-mask">
			<view class="reader">
				<view class="reader-header">
					<view class="reader-title">
						<text class="reader-book-name">{{ currentBookName }}</text>
						<text class="reader-episode-title"
							>{{ getChapterNo(currentEpisodeIndex) }} -
							{{ currentEpisodeTitle }}</text
						>
					</view>
					<view class="reader-close" @click="closeReader">
						<uni-icons type="closeempty" size="24" color="#999999"></uni-icons>
					</view>
				</view>
				<scroll-view
					scroll-y
					class="reader-content"
					:show-scrollbar="false"
					:scroll-top="readerScrollTop"
				>
					<view v-if="readingLoading" class="reader-text-wrap">
						<text class="reader-placeholder">正文加载中...</text>
					</view>
					<view v-else class="reader-text-sec">
						<text class="reader-text">{{ novelContent }}</text>
					</view>

					<!-- 底部章节切换按钮：跟随正文滚动，滑到底部可见 -->
					<view v-if="sourceChapterList.length > 0" class="reader-footer">
						<view class="reader-footer-btn-wrap">
							<uni-tag
								type="primary"
								:text="'上一章'"
								:inverted="true"
								size="large"
								:circle="true"
								:disabled="!hasPrevChapter"
								@click="hasPrevChapter && goToChapter(prevChapterIndex)"
							/>
						</view>
						<view class="reader-footer-btn-wrap">
							<uni-tag
								type="primary"
								:text="'下一章'"
								size="large"
								:circle="true"
								:disabled="!hasNextChapter"
								@click="hasNextChapter && goToChapter(nextChapterIndex)"
							/>
						</view>
					</view>
				</scroll-view>
			</view>
		</view>
	</app-layout>
</template>

<script lang="ts" setup>
import { ref, computed, onMounted, nextTick } from 'vue';
import { getRecordByFileType, getChapterInfo, getUserNovel, setUserNovel } from '@/api/novel';
import { getFile } from '@/api/system';

interface Book {
	id: string | number;
	fileTypeId?: string | number;
	filetypeId?: string | number;
	fileName: string;
	fileSuffix: string;
	fileAlias?: string;
	fileByName?: string;
	filePath?: string;
	[key: string]: any;
}

const fileType = ref('novel');
/** 每页章节数，与 Web 端保持一致 */
const PAGE_SIZE = 200;

/** uni-load-more 文案 */
const loadMoreText = {
	contentdown: '上拉加载更多',
	contentrefresh: '加载中...',
	contentnomore: '没有更多了',
};

// 左侧小说列表
const bookList = ref<Book[]>([]);
const activeNovel = ref<Book | null>(null);
const currentBookId = ref<string>('');
const listLoading = ref(false);
const hasError = ref(false);

// 右侧章节列表
const sourceChapterList = ref<string[]>([]);
const displayChapterList = ref<string[]>([]);
const chapterOptions = ref<{ label: string; value: number }[]>([]);
const currentChapterPage = ref(0);
const chapterLoading = ref(false);
const currentEpisodeIndex = ref<number>(0);
const chapterScrollTarget = ref('');

// 阅读状态
const currentEpisodeTitle = ref<string>('');
const readerVisible = ref(false);
const encoding = ref('');
const novelContent = ref<string>('');
const readingLoading = ref(false);
const readerScrollTop = ref(0);

const currentBookName = computed<string>(() => {
	const book = activeNovel.value || bookList.value.find((b) => b.fileName === currentBookId.value);
	return book ? bookName(book) : '';
});

/** 当前页在源章节列表中的起始索引 */
const displayStart = computed(() => currentChapterPage.value * PAGE_SIZE);

const currentPageLabel = computed(() => {
	const opt = chapterOptions.value.find((o) => o.value === currentChapterPage.value);
	return opt ? opt.label : '';
});

const hasPrevChapter = computed(() => currentEpisodeIndex.value > 0);
const hasNextChapter = computed(
	() =>
		sourceChapterList.value.length > 0 &&
		currentEpisodeIndex.value < sourceChapterList.value.length - 1
);

const prevChapterIndex = computed(() => Math.max(currentEpisodeIndex.value - 1, -1));
const nextChapterIndex = computed(() =>
	Math.min(currentEpisodeIndex.value + 1, sourceChapterList.value.length)
);

function isActiveBook(book: Book): boolean {
	return currentBookId.value === book.fileName;
}

function bookName(book: Book): string {
	return book.fileAlias || book.fileByName || book.fileName || '未命名小说';
}

function fileSuffixLabel(suffix: string): string {
	if (!suffix) return '文件';
	return suffix.replace(/^\./, '').toUpperCase();
}

/** 小说文件类型 id，兼容 fileTypeId / filetypeId 两种字段命名 */
function getFileTypeId(book: Book): any {
	return book.fileTypeId ?? book.filetypeId;
}

/**
 * 拆分章节字符串(如"第1章 章节标题")为章节序号和章节标题
 */
function splitChapter(raw: string): { no: string; title: string } {
	const text = (raw || '').trim();
	const sep = text.search(/\s+/);
	if (sep === -1) {
		return /^\s*第?\s*\d*\s*章/i.test(text) ? { no: text, title: '' } : { no: '', title: text };
	}
	return {
		no: text.slice(0, sep).trim(),
		title: text.slice(sep).trim(),
	};
}

function getChapterNo(index: number): string {
	const raw = sourceChapterList.value[index] ?? '';
	const { no } = splitChapter(raw);
	return no || `第 ${index + 1} 章`;
}

function getChapterTitle(raw: string): string {
	return splitChapter(raw).title;
}

/**
 * 获取小说文件列表
 */
async function getNovelList(onMount: boolean = true) {
	listLoading.value = true;
	hasError.value = false;
	try {
		const res: any = await getRecordByFileType({
			fileType: fileType.value,
		});
		if (res.code === 200 && res.data?.length > 0) {
			bookList.value = res.data;
		} else {
			bookList.value = [];
		}
	} catch (error) {
		console.error('获取小说列表失败:', error);
		hasError.value = true;
		bookList.value = [];
	} finally {
		listLoading.value = false;
	}

	if (onMount && bookList.value.length > 0) {
		const picked = await pickDefaultNovel();
		if (picked.novel) {
			await handleSelectBook(picked.novel, picked.record);
		}
	}
}

/**
 * 页面挂载时选出默认打开的小说：
 * 优先打开「当前正在阅读」的那本小说（getUserNovel 不传 novel_id 时，
 * 后端固定返回用户当前阅读的单条记录，novelId 即正在读小说的 fileName）。
 * 用该 novelId 在列表中匹配对应小说，找不到时降级为列表第一篇。
 */
async function pickDefaultNovel(): Promise<{
	novel: Book | null;
	record: any | null;
}> {
	if (bookList.value.length === 0) {
		return { novel: null, record: null };
	}

	let record: any = null;
	try {
		const novelRes: any = await getUserNovel({});
		if (novelRes.code === 200 && novelRes.data && novelRes.data.novelId) {
			record = novelRes.data;
		}
	} catch (e) {
		console.warn('获取当前阅读记录失败，降级为列表第一篇', e);
	}

	let target: Book | undefined = record
		? bookList.value.find((n) => n.fileName === record!.novelId)
		: undefined;

	if (!target) {
		target = bookList.value[0];
		record = null;
	}

	return { novel: target, record };
}

/**
 * 选择小说：加载阅读进度 + 章节信息
 */
async function handleSelectBook(item: Book, prefetchedRecord?: any) {
	if (!item || !item.fileName) return;

	const oldNovelId =
		activeNovel.value && activeNovel.value.fileName !== item.fileName
			? activeNovel.value.fileName
			: '';

	activeNovel.value = item;
	currentBookId.value = item.fileName;
	sourceChapterList.value = [];
	displayChapterList.value = [];
	chapterOptions.value = [];
	currentChapterPage.value = 0;
	currentEpisodeIndex.value = 0;
	chapterScrollTarget.value = '';
	readerVisible.value = false;

	try {
		// 1. 获取当前小说的阅读进度（单条记录对象）
		let record: any = null;
		if (prefetchedRecord !== undefined) {
			record = prefetchedRecord && prefetchedRecord.novelId ? prefetchedRecord : null;
		} else {
			const novelRes: any = await getUserNovel({
				novel_id: item.fileName,
				oldNovelId,
			});
			if (novelRes.code === 200 && novelRes.data && novelRes.data.novelId) {
				record = novelRes.data;
			}
		}

		// 2. 加载章节元数据
		encoding.value = await loadChapterMetadata();

		if (sourceChapterList.value.length === 0) {
			currentEpisodeTitle.value = '';
			novelContent.value = '暂无章节内容';
			return;
		}

		let targetIndex = 0;
		if (record && record.chapterNumber != null) {
			const savedChapterNum = Number(record.chapterNumber) || 1;
			targetIndex = savedChapterNum - 1;
			if (targetIndex < 0) targetIndex = 0;
			if (targetIndex >= sourceChapterList.value.length) {
				targetIndex = sourceChapterList.value.length - 1;
			}
		}

		currentEpisodeIndex.value = targetIndex;
		const page = Math.floor(targetIndex / PAGE_SIZE);
		currentChapterPage.value = page;
		filterChaptersByPage(page);

		const raw = sourceChapterList.value[targetIndex] ?? '';
		currentEpisodeTitle.value = getChapterTitle(raw) || getChapterNo(targetIndex);

		nextTick(() => {
			chapterScrollTarget.value = `ep-${targetIndex}`;
		});
	} catch (error) {
		console.error('选择小说失败:', error);
	}
}

/**
 * 加载章节元数据（章节标题列表）
 */
async function loadChapterMetadata() {
	if (!activeNovel.value) return '';
	chapterLoading.value = true;
	try {
		const item = activeNovel.value;
		const filePath = item.filePath || '';
		const fullPath = `${filePath}/${item.fileName}${item.fileSuffix}`;

		const res: any = await getChapterInfo({
			filePath: fullPath,
			fileTypeId: getFileTypeId(item),
		});

		if (res.code === 200 && res.data?.chapters) {
			sourceChapterList.value = res.data.chapters;
			generateChapterOptions();
			return res.data.encoding || '';
		} else {
			sourceChapterList.value = [];
			chapterOptions.value = [];
			return '';
		}
	} finally {
		chapterLoading.value = false;
	}
}

/**
 * 生成分页选项
 */
function generateChapterOptions() {
	const total = sourceChapterList.value.length;
	const totalPages = Math.ceil(total / PAGE_SIZE);
	const options: { label: string; value: number }[] = [];

	for (let i = 0; i < totalPages; i++) {
		const start = i * PAGE_SIZE + 1;
		const end = Math.min((i + 1) * PAGE_SIZE, total);
		options.push({
			label: `${start}章 ~ ${end}章`,
			value: i,
		});
	}
	chapterOptions.value = options;
}

/**
 * 根据页码过滤显示的章节
 */
function filterChaptersByPage(page: number) {
	const start = page * PAGE_SIZE;
	const end = start + PAGE_SIZE;
	displayChapterList.value = sourceChapterList.value.slice(start, end);
}

function handleChapterPageChange(page: number) {
	if (page === undefined || page === null) return;
	currentChapterPage.value = page;
	filterChaptersByPage(page);
	chapterScrollTarget.value = '';
}

function onPagePickerChange(e: any) {
	const index = Number(e?.detail?.value ?? 0);
	const page = chapterOptions.value[index]?.value;
	if (page !== undefined) {
		handleChapterPageChange(page);
	}
}

function handleSelectEpisode(index: number, title: string) {
	if (!activeNovel.value) return;
	if (index < 0 || index >= sourceChapterList.value.length) return;

	currentEpisodeIndex.value = index;
	currentEpisodeTitle.value = getChapterTitle(title) || getChapterNo(index);
	readerVisible.value = true;
	resetReaderScroll();

	openChapter(index);
}

/** 重置阅读区滚动位置到顶部 */
function resetReaderScroll() {
	// scroll-top 需要发生数值变化才会真正触发滚动，这里先归零再设一个极小值再归零
	readerScrollTop.value = 0;
	nextTick(() => {
		readerScrollTop.value = 1;
		nextTick(() => {
			readerScrollTop.value = 0;
		});
	});
}

/** 从目录选择章节并保存进度、加载正文 */
async function openChapter(index: number) {
	if (!activeNovel.value) return;

	// 同步页码
	const targetPage = Math.floor(index / PAGE_SIZE);
	if (targetPage !== currentChapterPage.value) {
		currentChapterPage.value = targetPage;
		filterChaptersByPage(targetPage);
	}
	currentEpisodeIndex.value = index;
	const raw = sourceChapterList.value[index] ?? '';
	currentEpisodeTitle.value = getChapterTitle(raw) || getChapterNo(index);

	await saveReadingProgress(index);
	await getNovelDetail(index + 1);
}

async function saveReadingProgress(index: number) {
	if (!activeNovel.value) return;
	try {
		await setUserNovel({
			novel_id: activeNovel.value.fileName,
			chapterNumber: index + 1,
		});
	} catch (e) {
		console.warn('保存阅读进度失败', e);
	}
}

async function goToChapter(index: number) {
	if (!activeNovel.value) return;

	const targetIndex = index;
	if (targetIndex < 0 || targetIndex >= sourceChapterList.value.length) return;

	resetReaderScroll();

	const targetPage = Math.floor(targetIndex / PAGE_SIZE);
	if (targetPage !== currentChapterPage.value) {
		currentChapterPage.value = targetPage;
		filterChaptersByPage(targetPage);
	}
	currentEpisodeIndex.value = targetIndex;
	const raw = sourceChapterList.value[targetIndex] ?? '';
	currentEpisodeTitle.value = getChapterTitle(raw) || getChapterNo(targetIndex);

	nextTick(() => {
		chapterScrollTarget.value = `ep-${targetIndex}`;
	});

	await saveReadingProgress(targetIndex);
	await getNovelDetail(targetIndex + 1);
}

function closeReader() {
	readerVisible.value = false;
}

/**
 * 获取小说正文内容
 */
async function getNovelDetail(chapterNumber: number) {
	if (!activeNovel.value) {
		readingLoading.value = false;
		return;
	}

	readingLoading.value = true;
	novelContent.value = '';
	try {
		const item = activeNovel.value;
		const buffer: any = await getFile({
			fileUrl: `${item.filePath || ''}/${item.fileName}${item.fileSuffix}`,
			postType: 'chapterView',
			chapterNumber: chapterNumber,
			fileTypeId: getFileTypeId(item),
		});

		let text = '';
		if (buffer && typeof buffer === 'object' && buffer.byteLength !== undefined) {
			text = decodeChapterText(buffer, encoding.value);
		} else if (typeof buffer === 'string') {
			text = buffer;
		}

		novelContent.value = formatContent(text);
	} catch (error) {
		console.error('获取章节内容失败:', error);
		novelContent.value = '加载章节内容失败，请稍后重试。';
	} finally {
		readingLoading.value = false;
	}
}

/**
 * 多端兼容地将章节字节解码为文本。
 */
function decodeChapterText(buffer: ArrayBuffer, enc: string): string {
	if (typeof TextDecoder !== 'undefined') {
		try {
			return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(buffer));
		} catch (e) {
			// 字节不是合法 UTF-8，可能为 GBK 等中文编码
		}
		try {
			const label = normalizeEncoding(enc);
			return new TextDecoder(label, { fatal: true }).decode(new Uint8Array(buffer));
		} catch (e) {
			return new TextDecoder('utf-8').decode(new Uint8Array(buffer));
		}
	}

	return decodeUtf8FromBase64(buffer);
}

/**
 * 使用 uni.arrayBufferToBase64 + 纯 JS 解码 UTF-8（不依赖 TextDecoder / atob）
 */
function decodeUtf8FromBase64(buffer: ArrayBuffer): string {
	try {
		const b64 = uni.arrayBufferToBase64(buffer as any);
		const b64chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
		const bytes: number[] = [];
		for (let i = 0; i < b64.length; i += 4) {
			const e1 = b64chars.indexOf(b64[i]);
			const e2 = b64chars.indexOf(b64[i + 1]);
			const e3 = b64chars.indexOf(b64[i + 2]);
			const e4 = b64chars.indexOf(b64[i + 3]);
			bytes.push((e1 << 2) | (e2 >> 4));
			if (e3 !== -1) bytes.push(((e2 & 15) << 4) | (e3 >> 2));
			if (e4 !== -1) bytes.push(((e3 & 3) << 6) | e4);
		}
		let str = '';
		for (let i = 0; i < bytes.length; i++) {
			const c = bytes[i];
			if (c < 0x80) {
				str += String.fromCharCode(c);
			} else if (c > 0xbf && c < 0xe0) {
				str += String.fromCharCode(((c & 0x1f) << 6) | (bytes[i + 1] & 0x3f));
				i++;
			} else if (c >= 0xe0 && c < 0xf0) {
				str += String.fromCharCode(
					((c & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f)
				);
				i += 2;
			}
		}
		return str;
	} catch (e) {
		return '';
	}
}

/**
 * 统一解码时的编码名称：将后端常见命名映射到 TextDecoder 支持的 label
 */
function normalizeEncoding(enc: string): string {
	if (!enc) return 'utf-8';
	const e = enc.toLowerCase();
	if (e === 'gb2312' || e === 'gbk' || e === 'gb18030') return 'gbk';
	return e;
}

/**
 * 格式化章节正文
 */
function formatContent(raw: string): string {
	if (!raw) return '';
	const text = (raw || '').replace(/^\s+|\s+$/g, '');
	return text;
}

onMounted(() => {
	getNovelList();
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
	overflow: hidden;
}

.novel-container {
	display: flex;
	width: 100%;
	height: 100%;
	padding: 20rpx;
	box-sizing: border-box;
	background: #f5f6fa;
}

/* 左侧小说面板 */
.novel-panel {
	flex: 1;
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

.panel-sub-ellipsis {
	max-width: 100%;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	display: block;
}

.episode-toolbar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 16rpx;
	padding: 14rpx 24rpx;
	border-bottom: 1rpx solid #f0f2f8;
	background-color: #fafbfe;
	flex-shrink: 0;
}

.toolbar-label {
	font-size: 22rpx;
	color: #9aa0b4;
	flex-shrink: 0;
}

.toolbar-picker {
	flex: 1;
	min-width: 0;
	display: flex;
	justify-content: flex-end;
}

.page-select {
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 6rpx;
	padding: 8rpx 18rpx;
	background-color: #edf3ff;
	border-radius: 12rpx;
	max-width: 300rpx;
}

.page-select-text {
	font-size: 22rpx;
	color: #4b7aff;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.novel-scroll {
	flex: 1;
	height: 0;
	padding: 8rpx 4rpx;
	box-sizing: border-box;
}

.book-item {
	display: flex;
	align-items: center;
	gap: 16rpx;
	margin: 6rpx 12rpx;
	padding: 18rpx 20rpx;
	border-radius: 16rpx;
	box-sizing: border-box;
	transition: background-color 0.2s;
	cursor: pointer;
}

.book-item:active {
	background-color: #f0f2f8;
}

.book-item-active {
	background-color: #edf3ff;
}

.book-icon {
	font-size: 36rpx;
	flex-shrink: 0;
}

.book-info {
	flex: 1;
	min-width: 0;
}

.book-name {
	display: block;
	font-size: 30rpx;
	font-weight: 600;
	color: #333333;
	line-height: 1.4;
	word-break: break-all;
}

.book-item-active .book-name {
	color: #2f6bff;
}

.book-tag {
	display: inline-flex;
	align-items: center;
	margin-top: 8rpx;
}


.gap {
	width: 20rpx;
	flex-shrink: 0;
}

/* 右侧章节面板 */
.episode-panel {
	flex: 1;
	height: 100%;
	display: flex;
	flex-direction: column;
	background-color: #ffffff;
	border-radius: 24rpx;
	box-shadow: 0 6rpx 24rpx rgba(31, 58, 147, 0.06);
	overflow: hidden;
}

.episode-scroll {
	flex: 1;
	height: 0;
	padding: 8rpx 4rpx 0;
	box-sizing: border-box;
}

.episode-list,
.novel-list {
	background-color: transparent;
}

.novel-list :deep(.uni-list-item__container),
.episode-list :deep(.uni-list-item__container) {
	padding: 0 !important;
	border-bottom: none !important;
	background-color: transparent !important;
}

.episode-item {
	margin: 6rpx 12rpx;
	padding: 20rpx 24rpx;
	border-radius: 16rpx;
	box-sizing: border-box;
	transition: background-color 0.2s;
	cursor: pointer;
}

.episode-item:active {
	background-color: #f0f2f8;
}

.episode-item-active {
	background-color: #edf3ff;
}

.episode-num {
	display: block;
	font-size: 28rpx;
	font-weight: 600;
	color: #4b7aff;
	line-height: 1.4;
}

.episode-title {
	display: block;
	font-size: 26rpx;
	color: #666666;
	line-height: 1.5;
	margin-top: 6rpx;
	word-break: break-all;
}

.episode-item-active .episode-title {
	color: #2f6bff;
	font-weight: 500;
}

/* 空/加载状态 */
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
	color: #4b7aff;
	background-color: #edf3ff;
	border-radius: 32rpx;
}

.empty-action:active {
	background-color: #dce8ff;
}

/* 全屏阅读 */
.reader-mask {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	z-index: 999;
	background-color: #f7f4ec;
	display: flex;
	align-items: center;
	justify-content: center;
}

.reader {
	width: 100%;
	height: 100%;
	background-color: #f7f4ec;
	display: flex;
	flex-direction: column;
	position: relative;
}

.reader-header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 30rpx;
	padding-top: calc(30rpx + var(--status-bar-height, 0px));
	border-bottom: 1rpx solid #e8e2d4;
	flex-shrink: 0;
}

.reader-title {
	flex: 1;
	min-width: 0;
	display: flex;
	flex-direction: column;
}

.reader-book-name {
	font-size: 26rpx;
	color: #999999;
}

.reader-episode-title {
	font-size: 34rpx;
	font-weight: bold;
	color: #333333;
	margin-top: 6rpx;
}

.reader-close {
	font-size: 40rpx;
	color: #999999;
	padding: 10rpx;
	line-height: 1;
}

.reader-content {
	flex: 1;
	height: 0;
	padding: 30rpx;
	box-sizing: border-box;
}

.reader-text-wrap {
	display: flex;
	align-items: center;
	justify-content: center;
	min-height: 100%;
}

.reader-text-sec {
	min-height: 100%;
	display: flex;
	flex-direction: column;
}

.reader-text {
	font-size: 32rpx;
	color: #333333;
	line-height: 1.8;
	text-align: justify;
	white-space: pre-wrap;
	word-break: break-all;
}

.reader-placeholder {
	font-size: 30rpx;
	color: #bbbbbb;
}

/* 底部章节切换按钮 */
.reader-footer {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 24rpx;
	margin-top: 48rpx;
	padding: 36rpx 0 60rpx;
	border-top: 1rpx solid #e8e2d4;
}

.reader-footer-btn-wrap {
	flex: 1;
	display: flex;
	justify-content: center;
}
</style>
