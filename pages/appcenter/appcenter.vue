<template>
	<app-layout>
		<scroll-view class="app-center" scroll-y>
			<view v-if="childMenus.length" class="menu-list">
				<view
					v-for="item in childMenus"
					:key="item.path"
					class="menu-item"
					@click="handleMenuTap(item)"
				>
					<view class="menu-item-icon">
						<template v-if="item.iconIsOnline === 0">
							<uni-icons :color="'#2979ff'" :type="item.icon" size="24"></uni-icons>
						</template>
						<template v-if="item.iconIsOnline === 1">
							<SvgIcon
								:showUpload="false"
								:source="'online'"
								:name="item.icon"
								mode="image"
								:size="24"
								:color="'#2979ff'"
							/>
						</template>
					</view>
					<view class="menu-item-main">
						<text class="menu-item-title">{{ item.title }}</text>
					</view>
					<text class="menu-item-arrow">›</text>
				</view>
			</view>
			<view v-else class="empty">
				<text class="empty-text">暂无子菜单</text>
			</view>
		</scroll-view>
	</app-layout>
</template>

<script lang="ts" setup>
import { ref, computed, watch } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { useRouterStore } from '@/store/modules/router';
import { getCurrentPage } from '@/utils/router';
import { SvgIcon } from '@/components/SvgIcon/index';

interface MenuItem {
	name: string;
	title: string;
	path: string;
	icon?: string;
	iconIsOnline?: number;
	children?: MenuItem[];
}

const routerStore = useRouterStore();
const currentPath = ref('');

const tabList = computed<MenuItem[]>(() => routerStore.getTabList || []);

const currentMenu = computed<MenuItem | null>(() => {
	if (!currentPath.value) return null;
	for (const item of tabList.value) {
		if (normalizePath(item.path) === currentPath.value) return item;
		const found = findMenuByPath(item.children, currentPath.value);
		if (found) return found;
	}
	return null;
});

const childMenus = computed<MenuItem[]>(() => {
	const children = currentMenu.value?.children || [];
	return children.filter((item) => !item.children || item.children.length === 0);
});

function normalizePath(path: string): string {
	if (!path) return '';
	return path.startsWith('/') ? path : '/' + path;
}

function findMenuByPath(items: MenuItem[] | undefined, path: string): MenuItem | null {
	if (!items) return null;
	for (const item of items) {
		if (normalizePath(item.path) === path) return item;
		const found = findMenuByPath(item.children, path);
		if (found) return found;
	}
	return null;
}

function handleMenuTap(item: MenuItem) {
	const target = normalizePath(item.path);
	if (!target || target === currentPath.value) return;
	uni.navigateTo({ url: target });
}

onLoad(() => {
	currentPath.value = getCurrentPage();
});

watch(
	() => routerStore.getTabList,
	() => {
		if (!currentPath.value) {
			currentPath.value = getCurrentPage();
		}
	}
);
</script>

<style scoped>
.app-center {
	height: 100%;
	padding: 24rpx;
	box-sizing: border-box;
	background-color: #f5f6fa;
}

.menu-list {
	display: flex;
	flex-direction: column;
	gap: 20rpx;
}

.menu-item {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 28rpx 30rpx;
	background-color: #ffffff;
	border-radius: 16rpx;
	box-shadow: 0 4rpx 20rpx rgba(31, 45, 89, 0.06);
}

.menu-item:active {
	background-color: #f0f2f8;
}

.menu-item-icon {
	width: 56rpx;
	height: 56rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	flex-shrink: 0;
	margin-right: 20rpx;
}

.menu-item-main {
	flex: 1;
	min-width: 0;
	display: flex;
	flex-direction: column;
}

.menu-item-title {
	font-size: 30rpx;
	font-weight: 600;
	color: #333333;
}

.menu-item-arrow {
	font-size: 40rpx;
	color: #b0b6c4;
	margin-left: 20rpx;
	line-height: 1;
}

.empty {
	display: flex;
	align-items: center;
	justify-content: center;
	padding-top: 200rpx;
}

.empty-text {
	font-size: 28rpx;
	color: #9aa0b4;
}
</style>
