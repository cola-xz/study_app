<template>
	<app-layout :hideTabBar="true">
		<template #['nav-left']>
			<view class="nav-back" @click="handleBack">
				<uni-icons type="left" size="26" color="#333"></uni-icons>
			</view>
		</template>
		<view class="page">
			<!-- 小说列表 -->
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
						<view class="empty-action" @click="getNovelList">点击重试</view>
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
										<view class="book-tag">
											<uni-tag
												:type="isActiveBook(book) ? 'primary' : 'default'"
												:text="fileSuffixLabel(book.fileSuffix)"
												:inverted="!isActiveBook(book)"
												size="small"
												:circle="true"
											/>
										</view>
									</view>
								</view>
							</template>
						</uni-list-item>
					</uni-list>
				</scroll-view>
			</view>
		</view>

		<!-- 小说详情 -->
		<view v-if="detailVisible" class="detail-mask">
			<view class="detail">
				<view class="detail-header">
					<view class="detail-header-left" @click.stop>
						<view class="detail-back" @click="closeDetail">
							<uni-icons type="back" size="22" color="#ffffff"></uni-icons>
						</view>
					</view>
					<view class="detail-title-wrap">
						<text class="detail-title">{{ detailBookName }}</text>
						<text class="detail-subtitle">{{ detailSubTitle }}</text>
					</view>
					<view class="detail-header-right"></view>
				</view>

				<!-- 点击左侧区域弹出章节列表 -->
				<view class="detail-body" @click="openChapterDrawer">
					<view v-if="chapterLoading" class="detail-center">
						<uni-load-more status="loading" :content-text="loadMoreText" />
					</view>
					<view v-else-if="sourceChapterList.length === 0" class="detail-center">
						<uni-icons type="info" size="44" color="#c5ccdb"></uni-icons>
						<text class="empty-text">暂无章节</text>
					</view>
					<scroll-view
						v-else
						scroll-y
						class="detail-content"
						:show-scrollbar="false"
						:scroll-top="readerScrollTop"
					>
						<view v-if="readingLoading" class="reader-text-wrap">
							<text class="reader-placeholder">正文加载中...</text>
						</view>
						<view v-else class="reader-text-sec">
							<text class="reader-text">{{ novelContent }}</text>
						</view>
					</scroll-view>
				</view>

				<view v-if="sourceChapterList.length > 0" class="detail-footer" @click.stop>
					<view class="footer-btn-wrap" @click="prevChapter">
						<uni-tag
							type="primary"
							:text="'上一章'"
							:inverted="true"
							size="large"
							:circle="true"
							:disabled="!hasPrevChapter"
						/>
					</view>
					<view class="footer-btn-wrap" @click="nextChapter">
						<uni-tag
							type="primary"
							:text="'下一章'"
							size="large"
							:circle="true"
							:disabled="!hasNextChapter"
						/>
					</view>
				</view>
			</view>
		</view>

		<!-- 左侧章节抽屉 -->
		<view v-if="drawerVisible" class="drawer-mask" @click="closeChapterDrawer">
			<view class="drawer" @click.stop>
				<view class="drawer-head">
					<view class="panel-title-row">
						<view class="panel-title-dot"></view>
						<text class="panel-title">章节目录</text>
					</view>
					<text class="panel-sub panel-sub-ellipsis">{{ detailBookName }}</text>
				</view>
				<view v-if="chapterOptions.length > 1" class="episode-toolbar">
					<text class="toolbar-label">章节范围</text>
					<view class="range-select-wrap" @click="openRangePicker">
						<view class="page-select">
							<text class="page-select-text">{{ currentPageLabel }}</text>
							<uni-icons type="bottom" size="14" color="#4b7aff"></uni-icons>
						</view>
					</view>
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
										'episode-item-active': currentEpisodeIndex === displayStart + index,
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

		<!-- 章节范围选择 -->
		<view v-if="rangePickerVisible" class="range-mask" @click="closeRangePicker">
			<view class="range-panel" @click.stop>
				<view class="range-head">
					<text class="range-cancel" @click="closeRangePicker">取消</text>
					<text class="range-title">选择章节范围</text>
					<text class="range-confirm" @click="confirmRangePicker">确定</text>
				</view>
				<scroll-view scroll-y class="range-list" :show-scrollbar="false">
					<view
						v-for="opt in chapterOptions"
						:key="opt.value"
						class="range-item"
						:class="{ 'range-item-active': rangePickerIndex === opt.value }"
						@click="rangePickerIndex = opt.value"
					>
						<text class="range-item-text">{{ opt.label }}</text>
						<uni-icons
							v-if="rangePickerIndex === opt.value"
							type="checkmarkempty"
							size="20"
							color="#4b7aff"
						></uni-icons>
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

const loadMoreText = {
	contentdown: '上拉加载更多',
	contentrefresh: '加载中...',
	contentnomore: '没有更多了',
};

// 小说列表
const bookList = ref<Book[]>([]);
const activeNovel = ref<Book | null>(null);
const currentBookId = ref<string>('');
const listLoading = ref(false);
const hasError = ref(false);

// 详情 / 当前阅读
const detailVisible = ref(false);
const sourceChapterList = ref<string[]>([]);
const displayChapterList = ref<string[]>([]);
const chapterOptions = ref<{ label: string; value: number }[]>([]);
const currentChapterPage = ref(0);
const chapterLoading = ref(false);
const currentEpisodeIndex = ref<number>(0);
const currentEpisodeTitle = ref<string>('');
const chapterScrollTarget = ref('');

// 章节抽屉
const drawerVisible = ref(false);

// 章节范围选择
const rangePickerVisible = ref(false);
const rangePickerIndex = ref(0);

// 阅读状态
const encoding = ref('');
const novelContent = ref<string>('');
const readingLoading = ref(false);
const readerScrollTop = ref(0);

const detailBookName = computed<string>(() => {
	const book = activeNovel.value || bookList.value.find((b) => b.fileName === currentBookId.value);
	return book ? bookName(book) : '';
});

const detailSubTitle = computed<string>(() => {
	if (sourceChapterList.value.length === 0) return '暂无章节';
	const no = getChapterNo(currentEpisodeIndex.value);
	return currentEpisodeTitle.value ? `${no} - ${currentEpisodeTitle.value}` : no;
});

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

function getFileTypeId(book: Book): any {
	return book.fileTypeId ?? book.filetypeId;
}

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
async function getNovelList() {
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
}

/**
 * 点击小说：显示小说详情（当前阅读章节正文）
 */
async function handleSelectBook(item: Book) {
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
	currentEpisodeTitle.value = '';
	chapterScrollTarget.value = '';
	drawerVisible.value = false;
	detailVisible.value = true;
	readerScrollTop.value = 0;

	try {
		// 1. 获取小说信息（阅读进度）
		let record: any = null;
		const novelRes: any = await getUserNovel({
			novel_id: item.fileName,
			oldNovelId,
		});
		if (novelRes.code === 200 && novelRes.data) {
			record = novelRes.data;
		}

		// 2. 获取章节列表
		encoding.value = await loadChapterMetadata();

		if (sourceChapterList.value.length === 0) {
			currentEpisodeIndex.value = 0;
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

		await getNovelDetail(targetIndex + 1);
	} catch (error) {
		console.error('选择小说失败:', error);
	}
}

/**
 * 获取章节列表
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

function openRangePicker() {
	if (chapterOptions.value.length <= 1) return;
	rangePickerIndex.value = currentChapterPage.value;
	rangePickerVisible.value = true;
}

function closeRangePicker() {
	rangePickerVisible.value = false;
}

function confirmRangePicker() {
	const page = rangePickerIndex.value;
	rangePickerVisible.value = false;
	if (page === currentChapterPage.value) return;
	handleChapterPageChange(page);
	drawerVisible.value = false;
}

/** 点击详情左侧区域，弹出章节列表 */
function openChapterDrawer() {
	if (sourceChapterList.value.length === 0) return;
	drawerVisible.value = true;
	nextTick(() => {
		chapterScrollTarget.value = '';
		nextTick(() => {
			chapterScrollTarget.value = `ep-${currentEpisodeIndex.value}`;
		});
	});
}

function closeChapterDrawer() {
	drawerVisible.value = false;
	rangePickerVisible.value = false;
}

function closeDetail() {
	detailVisible.value = false;
	drawerVisible.value = false;
	novelContent.value = '';
}

function handleSelectEpisode(index: number, title: string) {
	if (!activeNovel.value) return;
	if (index < 0 || index >= sourceChapterList.value.length) return;

	drawerVisible.value = false;
	resetReaderScroll();
	openChapter(index, title);
}

function resetReaderScroll() {
	readerScrollTop.value = 0;
	nextTick(() => {
		readerScrollTop.value = 1;
		nextTick(() => {
			readerScrollTop.value = 0;
		});
	});
}

function prevChapter() {
	if (!hasPrevChapter.value) return;
	resetReaderScroll();
	openChapter(currentEpisodeIndex.value - 1);
}

function nextChapter() {
	if (!hasNextChapter.value) return;
	resetReaderScroll();
	openChapter(currentEpisodeIndex.value + 1);
}

/** 选择章节：保存阅读进度并加载正文 */
async function openChapter(index: number, title?: string) {
	if (!activeNovel.value) return;
	if (index < 0 || index >= sourceChapterList.value.length) return;

	const targetPage = Math.floor(index / PAGE_SIZE);
	if (targetPage !== currentChapterPage.value) {
		currentChapterPage.value = targetPage;
		filterChaptersByPage(targetPage);
	}
	currentEpisodeIndex.value = index;
	const raw = title ?? sourceChapterList.value[index] ?? '';
	currentEpisodeTitle.value = getChapterTitle(raw) || getChapterNo(index);

	await saveReadingProgress(index);
	await getNovelDetail(index + 1);
}

/** 更新阅读章节 */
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

function decodeChapterText(buffer: ArrayBuffer, enc: string): string {
	let bytes: Uint8Array = new Uint8Array(0);
	try {
		if (buffer instanceof ArrayBuffer) {
			bytes = new Uint8Array(buffer);
		} else if (ArrayBuffer.isView(buffer)) {
			bytes = new Uint8Array((buffer as ArrayBufferView).buffer);
		}
	} catch (e) {
		bytes = new Uint8Array(0);
	}
	if (bytes.length === 0) {
		try {
			const b64 = uni.arrayBufferToBase64(buffer as any);
			bytes = base64ToBytes(b64);
		} catch (err) {
			bytes = new Uint8Array(0);
		}
	}

	if (bytes.length === 0) return '';

	const normalized = normalizeEncoding(enc);

	try {
		const decoder = new TextDecoder(normalized === 'utf-8' ? 'utf-8' : normalized, {
			fatal: true,
		});
		const decoded = decoder.decode(bytes);
		if (decoded && decoded.indexOf('\ufffd') === -1) return decoded;
	} catch (e) {
		// 按声明编码解码失败，继续尝试其他编码
	}

	if (isValidUtf8(bytes)) {
		return decodeUtf8(bytes);
	}

	if (normalized !== 'gbk') {
		try {
			const gbk = new TextDecoder('gbk', { fatal: true }).decode(bytes);
			if (gbk && gbk.indexOf('\ufffd') === -1) return gbk;
		} catch (e) {
			// TextDecoder 不支持 gbk 或解码失败
		}
	}

	const html = decodeWithHtmlTextArea(bytes, normalized === 'utf-8' ? 'gbk' : normalized);
	if (html !== null) return html;

	// GBK 兜底解码，保证 App 端无 TextDecoder 时也不乱码
	return decodeGbk(bytes);
}

let gbkTable: number[] | null = null;

function ensureGbkTable(): number[] | null {
	if (gbkTable) return gbkTable;
	try {
		if (typeof document === 'undefined' || !document.createElement) return null;
		const textarea = document.createElement('textarea');
		textarea.style.display = 'none';
		document.body.appendChild(textarea);
		const table: number[] = [];
		for (let i = 0; i < 256; i++) {
			const single = i < 128 ? String.fromCharCode(i) : '';
			for (let j = 0; j < 256; j++) {
				const hex =
					'&#x' +
					i.toString(16).padStart(2, '0') +
					';&#x' +
					j.toString(16).padStart(2, '0') +
					';';
				textarea.innerHTML = hex;
				const ch = textarea.value;
				table.push(ch && ch.length === 1 ? ch.charCodeAt(0) : single.charCodeAt(0) || 0);
			}
		}
		document.body.removeChild(textarea);
		gbkTable = table;
	} catch (e) {
		gbkTable = null;
	}
	return gbkTable;
}

function decodeGbk(bytes: Uint8Array): string {
	const table = ensureGbkTable();
	if (!table) return decodeUtf8(bytes);
	let str = '';
	let i = 0;
	while (i < bytes.length) {
		const c = bytes[i];
		if (c < 0x80) {
			str += String.fromCharCode(c);
			i++;
		} else if (i + 1 < bytes.length) {
			const code = table[(c << 8) | bytes[i + 1]];
			str += code ? String.fromCharCode(code) : '';
			i += 2;
		} else {
			i++;
		}
	}
	return str;
}

function base64ToBytes(b64: string): Uint8Array {
	const b64chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
	const bytes: number[] = [];
	for (let i = 0; i < b64.length; i += 4) {
		const e1 = b64chars.indexOf(b64[i]);
		const e2 = b64chars.indexOf(b64[i + 1]);
		const e3 = b64chars.indexOf(b64[i + 2]);
		const e4 = b64chars.indexOf(b64[i + 3]);
		if (e1 === -1 || e2 === -1) continue;
		bytes.push((e1 << 2) | (e2 >> 4));
		if (e3 !== -1) bytes.push(((e2 & 15) << 4) | (e3 >> 2));
		if (e4 !== -1) bytes.push(((e3 & 3) << 6) | e4);
	}
	return Uint8Array.from(bytes);
}

function isValidUtf8(bytes: Uint8Array): boolean {
	let i = 0;
	const len = bytes.length;
	while (i < len) {
		const c = bytes[i];
		if (c < 0x80) {
			i++;
		} else if (c >= 0xc2 && c <= 0xdf) {
			if (i + 1 >= len || (bytes[i + 1] & 0xc0) !== 0x80) return false;
			i += 2;
		} else if (c >= 0xe0 && c <= 0xef) {
			if (i + 2 >= len) return false;
			const c1 = bytes[i + 1];
			const c2 = bytes[i + 2];
			if ((c1 & 0xc0) !== 0x80 || (c2 & 0xc0) !== 0x80) return false;
			if (c === 0xe0 && c1 < 0xa0) return false;
			if (c === 0xed && c1 > 0x9f) return false;
			i += 3;
		} else if (c >= 0xf0 && c <= 0xf4) {
			if (i + 3 >= len) return false;
			const c1 = bytes[i + 1];
			const c2 = bytes[i + 2];
			const c3 = bytes[i + 3];
			if ((c1 & 0xc0) !== 0x80 || (c2 & 0xc0) !== 0x80 || (c3 & 0xc0) !== 0x80) return false;
			if (c === 0xf0 && c1 < 0x90) return false;
			if (c === 0xf4 && c1 > 0x8f) return false;
			i += 4;
		} else {
			return false;
		}
	}
	return true;
}

function decodeUtf8(bytes: Uint8Array): string {
	let str = '';
	let i = 0;
	const len = bytes.length;
	while (i < len) {
		const c = bytes[i];
		if (c < 0x80) {
			str += String.fromCharCode(c);
			i++;
		} else if (c >= 0xc2 && c <= 0xdf && i + 1 < len) {
			str += String.fromCharCode(((c & 0x1f) << 6) | (bytes[i + 1] & 0x3f));
			i += 2;
		} else if (c >= 0xe0 && c <= 0xef && i + 2 < len) {
			str += String.fromCharCode(
				((c & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f)
			);
			i += 3;
		} else if (c >= 0xf0 && c <= 0xf4 && i + 3 < len) {
			const cp =
				((c & 0x07) << 18) |
				((bytes[i + 1] & 0x3f) << 12) |
				((bytes[i + 2] & 0x3f) << 6) |
				(bytes[i + 3] & 0x3f);
			const cp2 = cp - 0x10000;
			str += String.fromCharCode(0xd800 + (cp2 >> 10), 0xdc00 + (cp2 & 0x3ff));
			i += 4;
		} else {
			str += String.fromCharCode(c);
			i++;
		}
	}
	return str;
}

function decodeWithHtmlTextArea(bytes: Uint8Array, label: string): string | null {
	try {
		if (typeof document === 'undefined' || !document.createElement) return null;
		const textarea = document.createElement('textarea');
		textarea.style.display = 'none';
		let hex = '';
		for (let i = 0; i < bytes.length; i++) {
			hex += '&#x' + bytes[i].toString(16).padStart(2, '0') + ';';
		}
		document.body.appendChild(textarea);
		textarea.innerHTML = hex;
		const result = textarea.value;
		document.body.removeChild(textarea);
		if (result && result.indexOf('\ufffd') === -1) return result;
	} catch (e) {
		// ignore
	}
	return null;
}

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
			if (e1 === -1 || e2 === -1) continue;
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

function normalizeEncoding(enc: string): string {
	if (!enc) return 'utf-8';
	const e = enc.toLowerCase();
	if (e === 'gb2312' || e === 'gbk' || e === 'gb18030') return 'gbk';
	return e;
}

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

.novel-panel {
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

.panel-sub-ellipsis {
	max-width: 100%;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	display: block;
}

.novel-scroll {
	flex: 1;
	height: 0;
	padding: 10rpx 0 16rpx;
	box-sizing: border-box;
}

.book-item {
	display: flex;
	align-items: center;
	gap: 18rpx;
	width: calc(100% - 32rpx);
	margin: 8rpx 16rpx;
	padding: 22rpx 24rpx;
	border-radius: 20rpx;
	box-sizing: border-box;
	transition: background-color 0.2s ease, transform 0.15s ease;
	cursor: pointer;
}

.book-item:active {
	background-color: #f2f5fb;
	transform: scale(0.99);
}

.book-item-active {
	background-color: #eef4ff;
	box-shadow: inset 0 0 0 1rpx rgba(75, 122, 255, 0.12);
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

.novel-list,
.episode-list {
	background-color: transparent;
}

.novel-list :deep(.uni-list-item__container),
.episode-list :deep(.uni-list-item__container) {
	padding: 0 !important;
	border-bottom: none !important;
	background-color: transparent !important;
}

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

/* 小说详情 */
.detail-mask {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	z-index: 998;
	background-color: #f7f4ec;
}

.detail {
	width: 100%;
	height: 100%;
	display: flex;
	flex-direction: column;
	background-color: #f7f4ec;
}

.detail-header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 24rpx 30rpx;
	padding-top: calc(24rpx + var(--status-bar-height, 0px));
	border-bottom: 1rpx solid #e8e2d4;
	flex-shrink: 0;
}

.detail-header-left,
.detail-header-right {
	width: 64rpx;
	flex-shrink: 0;
}

.detail-back {
	width: 56rpx;
	height: 56rpx;
	border-radius: 50%;
	background-color: #333333;
	display: flex;
	align-items: center;
	justify-content: center;
}

.detail-title-wrap {
	flex: 1;
	min-width: 0;
	display: flex;
	flex-direction: column;
	align-items: center;
}

.detail-title {
	font-size: 32rpx;
	font-weight: 600;
	color: #333333;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	max-width: 100%;
}

.detail-subtitle {
	font-size: 24rpx;
	color: #999999;
	margin-top: 6rpx;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	max-width: 100%;
}

.detail-body {
	flex: 1;
	height: 0;
	display: flex;
	flex-direction: column;
}

.detail-center {
	flex: 1;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 20rpx;
}

.detail-content {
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

.detail-footer {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 24rpx;
	padding: 24rpx 30rpx;
	border-top: 1rpx solid #e8e2d4;
	flex-shrink: 0;
}

.footer-btn-wrap {
	flex: 1;
	display: flex;
	justify-content: center;
}

/* 左侧章节抽屉 */
.drawer-mask {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	z-index: 1000;
	background-color: rgba(0, 0, 0, 0.45);
	display: flex;
}

.drawer {
	width: 72%;
	max-width: 620rpx;
	height: 100%;
	background-color: #ffffff;
	display: flex;
	flex-direction: column;
	box-shadow: 6rpx 0 24rpx rgba(0, 0, 0, 0.12);
	overflow: hidden;
}

.drawer-head {
	padding: 30rpx 28rpx 18rpx;
	padding-top: calc(30rpx + var(--status-bar-height, 0px));
	display: flex;
	flex-direction: column;
	gap: 6rpx;
	border-bottom: 1rpx solid #f0f2f8;
	flex-shrink: 0;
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

.range-select-wrap {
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

.episode-scroll {
	flex: 1;
	height: 0;
	box-sizing: border-box;
}

.episode-item {
	width: calc(100% - 40rpx);
	margin: 6rpx 20rpx;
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

/* 章节范围选择 */
.range-mask {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	z-index: 1100;
	background-color: rgba(0, 0, 0, 0.45);
	display: flex;
	flex-direction: column;
	justify-content: flex-end;
}

.range-panel {
	width: 100%;
	box-sizing: border-box;
	background-color: #ffffff;
	border-radius: 24rpx 24rpx 0 0;
	display: flex;
	flex-direction: column;
	overflow: hidden;
}

.range-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 28rpx 32rpx;
	border-bottom: 1rpx solid #f0f2f8;
	flex-shrink: 0;
}

.range-cancel {
	font-size: 28rpx;
	color: #9aa0b4;
	padding: 8rpx 0;
}

.range-title {
	font-size: 30rpx;
	font-weight: 600;
	color: #1f2329;
}

.range-confirm {
	font-size: 28rpx;
	color: #4b7aff;
	font-weight: 600;
	padding: 8rpx 0;
}

.range-list {
	flex: 1;
	height: 0;
	padding: 12rpx 20rpx;
	box-sizing: border-box;
}

.range-item {
	display: flex;
	align-items: center;
	justify-content: space-between;
	width: 100%;
	box-sizing: border-box;
	padding: 24rpx 24rpx;
	margin: 6rpx 0;
	border-radius: 16rpx;
	background-color: #fafbfe;
}

.range-item-active {
	background-color: #edf3ff;
}

.range-item-text {
	font-size: 28rpx;
	color: #333333;
}

.range-item-active .range-item-text {
	color: #2f6bff;
	font-weight: 600;
}
</style>
