<template>
	<view class="container">
		<view class="header">
			<text class="title">接口环境配置</text>
			<text class="desc">配置当前系统的请求地址（仅保存于本机，不影响其他用户）</text>
		</view>

		<view class="form">
			<view class="form-item">
				<text class="label">接口地址 (baseUrl)</text>
				<input
					class="input"
					v-model="form.baseUrl"
					placeholder="例如 http://192.168.129.200:8080"
					placeholder-class="placeholder"
				/>
			</view>
			<view class="form-item">
				<text class="label">WebSocket 地址 (wsUrl)</text>
				<input
					class="input"
					v-model="form.wsUrl"
					placeholder="例如 ws://192.168.129.200:8080"
					placeholder-class="placeholder"
				/>
			</view>

			<button class="btn primary" type="primary" @click="handleSave">保存</button>
			<button class="btn" @click="handleReset">恢复默认</button>
			<button class="btn" @click="handleBack">返回登录</button>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import envConfig from '@/env/index';
import { getApiConfig, setApiConfig, clearApiConfig } from '@/utils/apiConfig';
import { ROUTES } from '@/utils/router';

const form = ref({
	baseUrl: '',
	wsUrl: '',
});

/** 去掉 baseUrl 末尾的 /web/api 后缀，作为输入框值（后缀由界面固定展示） */
function stripApiSuffix(url: string): string {
	return (url || '').replace(/\/web\/api\/?$/, '');
}

onLoad(() => {
	const saved = getApiConfig();
	form.value.baseUrl = stripApiSuffix(saved?.baseUrl || envConfig.baseUrl);
	form.value.wsUrl = saved?.wsUrl || envConfig.wsUrl;
});

function handleSave() {
	const host = stripApiSuffix(form.value.baseUrl.trim()).replace(/\/+$/, '');
	const wsUrl = form.value.wsUrl.trim();
	if (!host) {
		uni.showToast({ title: '请输入接口地址', icon: 'none' });
		return;
	}
	if (!wsUrl) {
		uni.showToast({ title: '请输入 WebSocket 地址', icon: 'none' });
		return;
	}
	setApiConfig({ baseUrl: host, wsUrl });
	uni.showToast({ title: '保存成功', icon: 'success' });
}

function handleReset() {
	clearApiConfig();
	form.value.baseUrl = stripApiSuffix(envConfig.baseUrl);
	form.value.wsUrl = envConfig.wsUrl;
	uni.showToast({ title: '已恢复默认', icon: 'success' });
}

function handleBack() {
	uni.reLaunch({ url: ROUTES.login });
}
</script>

<style scoped>
.container {
	min-height: 100vh;
	background-color: #f5f6fa;
	padding: 60rpx 40rpx;
	box-sizing: border-box;
}

.header {
	margin-bottom: 40rpx;
}

.title {
	font-size: 40rpx;
	font-weight: bold;
	color: #333333;
	display: block;
}

.desc {
	font-size: 24rpx;
	color: #999999;
	margin-top: 12rpx;
	display: block;
}

.form {
	width: 100%;
}

.form-item {
	margin-bottom: 30rpx;
}

.label {
	font-size: 26rpx;
	color: #666666;
	display: block;
	margin-bottom: 12rpx;
}

.input-wrap {
	display: flex;
	align-items: center;
	height: 88rpx;
	background-color: #ffffff;
	border-radius: 12rpx;
	padding: 0 24rpx;
}

.input {
	flex: 1;
	height: 88rpx;
	background-color: transparent;
	padding: 0;
	font-size: 30rpx;
	color: #333333;
}

.suffix {
	flex-shrink: 0;
	margin-left: 8rpx;
	font-size: 26rpx;
	color: #999999;
	white-space: nowrap;
}

.placeholder {
	color: #c0c4cc;
}

.btn {
	width: 100%;
	margin-top: 20rpx;
	border-radius: 12rpx;
}
</style>
