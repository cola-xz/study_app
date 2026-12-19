<template>
	<app-layout :showNavBar="true">
		<scroll-view class="me-scroll" scroll-y>
			<!-- 顶部个人信息 -->
			<view class="me-header">
				<view class="me-profile">
					<view class="me-avatar-wrap">
						<image
							v-if="avatarUrl"
							class="me-avatar"
							:src="avatarUrl"
							mode="aspectFill"
						></image>
						<view
							v-else
							class="me-avatar me-avatar-placeholder"
							:style="{ backgroundColor: avatarColor(avatarName) }"
						>
							<text class="me-avatar-text">{{ avatarText }}</text>
						</view>
					</view>
					<view class="me-info">
						<text class="me-nickname">{{ nickname }}</text>
						<text class="me-account">账号：{{ account }}</text>
					</view>
					<view class="me-header-scan" @click="handleScan">
						<image
							class="me-header-scan-img"
							src="/static/personal/qrcode.png"
							mode="aspectFit"
						></image>
					</view>
				</view>
			</view>
			<!-- 扫一扫起的功能菜单 -->
			<view class="me-group">
				<view
					v-for="item in menuList"
					:key="item.key"
					class="me-cell"
					hover-class="me-cell-hover"
					@click="handleMenu(item)"
				>
					<view class="me-cell-icon" :style="{ backgroundColor: item.bg }">
						<uni-icons :type="item.icon" :size="18" :color="item.color"></uni-icons>
					</view>
					<text class="me-cell-title">{{ item.title }}</text>
					<text v-if="item.desc" class="me-cell-desc">{{ item.desc }}</text>
					<uni-icons type="right" :size="16" color="#c0c4cc"></uni-icons>
				</view>
			</view>

			<view class="me-group">
				<view class="me-cell" hover-class="me-cell-hover" @click="handleHome">
					<view class="me-cell-icon" style="background-color: #edf2fb">
						<uni-icons type="home-filled" :size="18" color="#576b95"></uni-icons>
					</view>
					<text class="me-cell-title">返回首页</text>
					<uni-icons type="right" :size="16" color="#c0c4cc"></uni-icons>
				</view>
				<view class="me-cell" hover-class="me-cell-hover" @click="handleLogout">
					<view class="me-cell-icon" style="background-color: #fff1f0">
						<uni-icons type="back" :size="18" color="#fa5151"></uni-icons>
					</view>
					<text class="me-cell-title me-cell-title-danger">退出登录</text>
					<uni-icons type="right" :size="16" color="#c0c4cc"></uni-icons>
				</view>
			</view>

			<!-- <view class="me-footer">
				<text class="me-footer-text">v1.0.0</text>
			</view> -->
		</scroll-view>
	</app-layout>
</template>

<script lang="ts" setup>
	import { computed } from 'vue';
	import { qrCodeScan } from '@/api/user';
	import { getToken } from '@/utils/request';
	import { setAvatarUrl } from '@/utils/avatarUrl';
	import { useUserStore } from '@/store/modules/user';

	const userStore = useUserStore();

	const nickname = computed(
		() => userStore.getUserInfo?.realName || userStore.getUserInfo?.nickname || '未设置昵称'
	);
	const account = computed(
		() => userStore.getUserInfo?.username || userStore.getUserInfo?.phone || '-'
	);

	const avatarName = computed(
		() => userStore.getUserInfo?.username || userStore.getUserInfo?.realName || ''
	);

	const avatarUrl = computed(() => {
		const avatar = userStore.getUserInfo?.avatarUrl;
		if (!avatar) return '';
		return setAvatarUrl(avatar) || '';
	});

	const avatarText = computed(() => firstChar(avatarName.value || nickname.value));

	const colors = [
		'#2979ff',
		'#52c41a',
		'#faad14',
		'#f5222d',
		'#722ed1',
		'#13c2c2',
		'#eb2f96',
		'#fa8c16',
	];
	function avatarColor(name?: string): string {
		if (!name) return colors[0];
		return colors[name.length % colors.length];
	}
	function firstChar(name?: string): string {
		return name ? name.charAt(0).toUpperCase() : '?';
	}

	interface MenuItem {
		key: string;
		title: string;
		desc?: string;
		icon: string;
		color: string;
		bg: string;
		action?: string;
	}

	const menuList: MenuItem[] = [
		{
			key: 'scan',
			title: '扫一扫',
			desc: '扫码登录',
			icon: 'scan',
			color: '#07c160',
			bg: '#e8f8ef',
			action: 'scan',
		},
		{
			key: 'collect',
			title: '收藏',
			icon: 'star-filled',
			color: '#ffb800',
			bg: '#fff8e7',
			action: 'collect',
		},
		{
			key: 'setting',
			title: '设置',
			icon: 'gear-filled',
			color: '#576b95',
			bg: '#edf2fb',
			action: 'setting',
		},
	];

	const handleMenu = (item: MenuItem) => {
		if (item.action === 'scan') {
			handleScan();
		} else {
			uni.showToast({ title: '敬请期待', icon: 'none' });
		}
	};

	const handleHome = () => {
		uni.reLaunch({ url: '/pages/home/home' });
	};

	const handleLogout = () => {
		uni.showModal({
			title: '提示',
			content: '确定要退出登录吗？',
			success: (res) => {
				if (res.confirm) {
					userStore.logout();
				}
			},
		});
	};

	const handleScan = () => {
		uni.scanCode({
			success: async (res) => {
				// res.result 就是二维码的内容，比如 "myapp://login?loginId=abc-123"
				const qrContent = res.result;

				// 从二维码内容中解析出 loginId
				const loginId = extractLoginIdFromUrl(qrContent);
				if (!loginId) {
					uni.showToast({ title: '无效二维码', icon: 'none' });
					return;
				}

				// 获取App端当前登录用户的Token
				const userToken = getToken();

				// 调用后端接口，告知该二维码已被扫描（先标记已扫描）
				try {
					await qrCodeScan({
						loginId: loginId,
						userToken: userToken,
					});
				} catch (error: any) {
					uni.showToast({ title: '扫码失败：' + error.message, icon: 'none' });
					return;
				}

				// 扫码成功后弹出确认框，由用户确认是否登录
				uni.showModal({
					title: '登录确认',
					content: '是否确认登录该网页端？',
					confirmText: '确认登录',
					cancelText: '取消',
					success: async (modalRes) => {
						if (!modalRes.confirm) {
							uni.showToast({ title: '已取消登录', icon: 'none' });
							return;
						}
						try {
							await qrCodeScan({
								loginId: loginId,
								userToken: userToken,
								confirm: 1,
							});
							uni.showToast({ title: '登录成功', icon: 'success' });
						} catch (error: any) {
							uni.showToast({ title: '确认登录失败：' + error.message, icon: 'none' });
						}
					},
				});
			},
			fail: (err) => {
				console.error('扫码失败', err);
			},
		});
	};

	// 从URL字符串中提取loginId参数的辅助函数
	function extractLoginIdFromUrl(url: string) {
		try {
			const urlObj = new URL(url);
			return urlObj.searchParams.get('loginId');
		} catch (e) {
			// 如果不是标准URL，尝试用正则匹配
			const match = url.match(/loginId=([^&]+)/);
			return match ? match[1] : null;
		}
	}
</script>

<style scoped>
	.me-scroll {
		height: 100%;
		background-color: #eff2f8;
		box-sizing: border-box;
	}

	.me-header {
		padding: 40rpx 30rpx 0;
		background-color: #eff2f8;
	}

	.me-profile {
		display: flex;
		align-items: center;
		padding: 32rpx;
		background-color: #ffffff;
		border-radius: 20rpx;
	}

	.me-avatar-wrap {
		margin-right: 24rpx;
	}

	.me-avatar {
		width: 120rpx;
		height: 120rpx;
		border-radius: 16rpx;
		background-color: #ffffff;
	}

	.me-avatar-placeholder {
		display: flex;
		align-items: center;
		justify-content: center;
		background-color: #2979ff;
	}

	.me-avatar-text {
		font-size: 56rpx;
		font-weight: 600;
		color: #ffffff;
	}

	.me-info {
		flex: 1;
		display: flex;
		flex-direction: column;
		min-width: 0;
	}

	.me-nickname {
		font-size: 40rpx;
		font-weight: 600;
		color: #1a1a1a;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.me-account {
		margin-top: 12rpx;
		font-size: 26rpx;
		color: #999999;
	}

	.me-header-scan {
		width: 64rpx;
		height: 64rpx;
		border-radius: 32rpx;
		background-color: #07c160;
		display: flex;
		align-items: center;
		justify-content: center;
		box-shadow: 0 4rpx 16rpx rgba(7, 193, 96, 0.25);
	}

	.me-header-scan-img {
		width: 40rpx;
		height: 40rpx;
	}

	.me-group {
		margin: 24rpx 30rpx 0;
		background-color: #ffffff;
		border-radius: 20rpx;
		overflow: hidden;
	}

	.me-cell {
		display: flex;
		align-items: center;
		padding: 28rpx 30rpx;
		position: relative;
	}

	.me-cell::after {
		content: '';
		position: absolute;
		left: 118rpx;
		right: 30rpx;
		bottom: 0;
		height: 1rpx;
		background-color: #f2f2f2;
	}

	.me-cell:last-child::after {
		display: none;
	}

	.me-cell-hover {
		background-color: #f7f7f7;
	}

	.me-cell-icon {
		width: 64rpx;
		height: 64rpx;
		border-radius: 14rpx;
		display: flex;
		align-items: center;
		justify-content: center;
		margin-right: 24rpx;
	}

	.me-cell-title {
		flex: 1;
		font-size: 32rpx;
		color: #1a1a1a;
	}

	.me-cell-title-danger {
		color: #fa5151;
	}

	.me-cell-desc {
		font-size: 26rpx;
		color: #999999;
		margin-right: 12rpx;
	}

	.me-footer {
		padding: 60rpx 0;
		display: flex;
		justify-content: center;
	}

	.me-footer-text {
		font-size: 24rpx;
		color: #c0c4cc;
	}
</style>
