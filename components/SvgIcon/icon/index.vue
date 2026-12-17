<template>
  <view class="svg-icon-container">
    <!-- 本地 sprite 图标 -->
    <svg
      v-if="source === 'local'"
      :class="svgClass"
      :style="svgStyle"
      aria-hidden="true"
      v-bind="$attrs"
    >
      <use :xlink:href="iconName" />
    </svg>

    <!-- 线上 SVG - image 模式：用 SVG 当 mask，背景色填充实现改色 -->
    <view
      v-else-if="source === 'online' && mode === 'image'"
      class="svg-icon-online svg-mask-icon"
      :class="svgClass"
      :style="onlineSvgStyle"
      v-bind="$attrs"
    ></view>

    <!-- 线上 SVG - svg 模式：直接内联 <svg> 插入，可自由改色/继承 currentColor -->
    <view
      v-else-if="source === 'online' && mode === 'svg' && onlineSvgContent"
      class="svg-icon-online"
      :class="svgClass"
      :style="svgStyle"
      aria-hidden="true"
      v-html="onlineSvgContent"
      v-bind="$attrs"
    ></view>
  </view>
</template>

<script setup lang="ts">
  import { computed, Ref, ref, watch } from 'vue';
  import envConfig from '@/env/index';
  import { getEffectiveBaseUrl } from '@/utils/apiConfig';

  const props = defineProps({
    /** 图标来源，本地还是线上(local,online) */
    source: {
      type: String,
      default: 'local',
    },
    /**
     * 线上图标的渲染方式：
     * - svg：内联 SVG（DOM 节点，可自由改色/继承 currentColor），默认
     * - image：用 SVG 作为 mask 图片渲染（浏览器按图片请求，性能更好）
     */
    mode: {
      type: String,
      default: 'svg',
    },
    /** 图标名称，对应 sprite 中的 id */
    name: {
      type: String,
      default: '',
    },
    /** 图标颜色，支持传入具体颜色值或 'currentColor' */
    color: {
      type: String,
      default: '',
    },
    /** 图标大小，支持数字(像素)或字符串(如 '1em', '20px') */
    size: {
      type: [Number, String],
      default: 16,
    },
    /** 自定义类名 */
    className: {
      type: String,
      default: '',
    },
  });

  // 图标名称，用于 <use> 标签
  const iconName: Ref<string> = ref('');

  // 远程 SVG 的 URL
  const onlineSvgUrl = computed(() => {
    if (!props.name) return '';
    const baseUrl = getEffectiveBaseUrl(envConfig.baseUrl);
    return `${baseUrl}/fileView/icon/${encodeURIComponent(
      props.name
    )}.svg?fileType=icon`;
  });

  // 远程 SVG 内联内容（仅 svg 模式使用）
  const onlineSvgContent = ref('');

  // 简单内存缓存，避免同一图标重复请求
  const svgCache = new Map<string, string>();

  // 规范化 SVG 源码：去掉宽高、注入 currentColor，便于外部控制尺寸和颜色
  const normalizeSvg = (raw: string) => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(raw, 'image/svg+xml');
    const root = doc.querySelector('svg');
    if (!root) return '';

    // 记录原始尺寸，用于补全 viewBox
    const originWidth = parseFloat(root.getAttribute('width') || '') || 0;
    const originHeight = parseFloat(root.getAttribute('height') || '') || 0;

    // 统一尺寸，交由外层控制
    root.setAttribute('width', '100%');
    root.setAttribute('height', '100%');

    // 缺失 viewBox 时用原始宽高补全
    if (!root.getAttribute('viewBox') && originWidth && originHeight) {
      root.setAttribute('viewBox', `0 0 ${originWidth} ${originHeight}`);
    }

    // 确保外层容器能够控制尺寸，但保留视口比例
    root.setAttribute('preserveAspectRatio', 'xMidYMid meet');

    // 让图标颜色跟随 currentColor
    root.setAttribute('fill', 'currentColor');

    return root.outerHTML;
  };

  // 加载远程 SVG 源码（仅 svg 模式需要）
  const loadOnlineSvg = (url: string) => {
    if (!url) {
      onlineSvgContent.value = '';
      return;
    }
    if (svgCache.has(url)) {
      onlineSvgContent.value = svgCache.get(url)!;
      return;
    }
    uni.request({
      url,
      method: 'GET',
      header: {
        'Content-Type': 'image/svg+xml',
      },
      success: (res) => {
        if (res.statusCode !== 200 || !res.data) return;
        const normalized = normalizeSvg(res.data as string);
        if (!normalized) return;
        svgCache.set(url, normalized);
        onlineSvgContent.value = normalized;
      },
      fail: (err) => {
        console.error('加载远程 SVG 失败:', err);
        onlineSvgContent.value = '';
      },
    });
  };

  // 同步本地 sprite 的 iconName / 按需加载远程 SVG
  watch(
    () => [props.source, props.name, props.mode],
    () => {
      if (props.source === 'local' && props.name) {
        iconName.value = `#icon-${props.name}`;
      }
      // 仅 svg 模式需要请求源码；image(mask) 模式直接用 URL 由浏览器加载
      if (props.source === 'online' && props.mode === 'svg') {
        loadOnlineSvg(onlineSvgUrl.value);
      }
    },
    { immediate: true }
  );

  // 计算 class
  const svgClass = computed(() => {
    const classes = ['svg-icon'];
    if (props.className) {
      classes.push(props.className);
    }
    return classes.join(' ');
  });

  // 计算 style（本地图标 / 线上 svg 模式共用）
  const svgStyle = computed(() => {
    const style: Record<string, string> = {};
    style['color'] = props.color || 'currentColor';
    style['fill'] = props.color || 'currentColor';

    const sizeVal = parseFloat(props.size.toString()) || 16;
    style['width'] = typeof sizeVal === 'number' ? `${sizeVal}px` : sizeVal;
    style['height'] = typeof sizeVal === 'number' ? `${sizeVal}px` : sizeVal;
    return style;
  });

  // 为线上 SVG 计算样式（image / mask 方案）
  const onlineSvgStyle = computed(() => {
    const style: Record<string, string> = {};

    // 应用尺寸（作用于外层 view）
    const sizeVal = parseFloat(props.size.toString()) || 16;
    const pxVal = typeof sizeVal === 'number' ? `${sizeVal}px` : sizeVal;
    style['width'] = pxVal;
    style['height'] = pxVal;
    style['display'] = 'inline-block';

    // 用 SVG 作为遮罩，背景色填充即为图标颜色
    const maskUrl = `url("${onlineSvgUrl.value}")`;
    style['maskImage'] = maskUrl;
    style['-webkit-mask-image'] = maskUrl;
    style['maskSize'] = '100% 100%';
    style['-webkit-mask-size'] = '100% 100%';
    style['maskRepeat'] = 'no-repeat';
    style['-webkit-mask-repeat'] = 'no-repeat';
    style['maskPosition'] = 'center';
    style['-webkit-mask-position'] = 'center';
    // 明确使用 alpha 遮罩，避免部分浏览器按亮度(luminance)解析导致全透明
    style['maskMode'] = 'alpha';
    style['-webkit-mask-mode'] = 'alpha';

    // 仅在显式传入 color 时使用该颜色；否则继承当前文字颜色
    style['backgroundColor'] = props.color || 'currentColor';

    return style;
  });
</script>

<style scoped>
  .svg-icon-container {
    width: 100%;
    height: 100%;
    display: flex;
    justify-content: center;
    align-items: center;
  }

  /* 线上 SVG 容器（svg / image 共用） */
  .svg-icon-online {
    display: inline-flex;
    vertical-align: middle;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    overflow: hidden;
  }

  /* 内联 svg 撑满容器 */
  .svg-icon-online :deep(svg) {
    width: 100%;
    height: 100%;
    display: block;
  }

  /* image(mask) 模式不需要 svg 撑满规则的影响，仍保持 inline-block 布局 */
  .svg-icon-online.svg-mask-icon {
    display: inline-block;
  }
</style>
