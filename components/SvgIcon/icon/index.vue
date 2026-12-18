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

    <!-- 线上 SVG - image 模式：直接用背景图加载远程 SVG -->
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

  // 把 uni.request 返回的数据统一转成 SVG 文本（兼容 H5 返回字符串、App/小程序返回 ArrayBuffer）
  const toSvgText = (data: any): string => {
    if (typeof data === 'string') return data;
    if (data instanceof ArrayBuffer) {
      try {
        if (typeof TextDecoder !== 'undefined') {
          return new TextDecoder('utf-8').decode(new Uint8Array(data));
        }
      } catch (e) {
        // ignore
      }
      let s = '';
      const arr = new Uint8Array(data);
      for (let i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i]);
      return s;
    }
    try {
      return JSON.stringify(data);
    } catch (e) {
      return String(data);
    }
  };

  // 确保内联后的 svg 带有标准命名空间，否则 App WebView 中不会渲染
  const ensureSvgNamespace = (raw: string) => {
    let text = raw.trim();
    if (!/<svg[\s>]/i.test(text)) return '';
    if (!/xmlns\s*=\s*["']http:\/\/www\.w3\.org\/2000\/svg["']/i.test(text)) {
      text = text.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    return text;
  };

  // 规范化 SVG 源码：去掉宽高、注入 currentColor，便于外部控制尺寸和颜色
  const normalizeSvg = (raw: string) => {
    if (!raw || typeof raw !== 'string') return '';
    // 文本级预处理：保证有命名空间
    const prepared = ensureSvgNamespace(raw);
    if (!prepared) return '';

    // 文本级替换，不依赖 DOMParser（App WebView 对 SVG 的 DOMParser 行为不稳定）
    let svgText = prepared;

    // 记录原始尺寸，用于补全 viewBox
    const svgOpenMatch = svgText.match(/<svg\b[^>]*>/i);
    if (!svgOpenMatch) return '';
    const openTag = svgOpenMatch[0];
    const widthMatch = openTag.match(/\swidth\s*=\s*["']([^"']+)["']/i);
    const heightMatch = openTag.match(/\sheight\s*=\s*["']([^"']+)["']/i);
    const originWidth = parseFloat(widthMatch ? widthMatch[1] : '') || 0;
    const originHeight = parseFloat(heightMatch ? heightMatch[1] : '') || 0;

    // 统一尺寸，交由外层控制
    let newOpenTag = openTag
      .replace(/\swidth\s*=\s*["'][^"']*["']/i, '')
      .replace(/\sheight\s*=\s*["'][^"']*["']/i, '');
    newOpenTag = newOpenTag.replace(
      /<svg\b/i,
      '<svg width="100%" height="100%"'
    );

    // 缺失 viewBox 时用原始宽高补全
    if (!/\sviewBox\s*=/i.test(newOpenTag) && originWidth && originHeight) {
      newOpenTag = newOpenTag.replace(
        /<svg\b/i,
        `<svg viewBox="0 0 ${originWidth} ${originHeight}"`
      );
    }

    // 确保外层容器能够控制尺寸，但保留视口比例
    if (!/preserveAspectRatio\s*=/i.test(newOpenTag)) {
      newOpenTag = newOpenTag.replace(
        /<svg\b/i,
        '<svg preserveAspectRatio="xMidYMid meet"'
      );
    }

    // 根节点注入 currentColor
    newOpenTag = newOpenTag.replace(/\sfill\s*=\s*["'][^"']*["']/i, '');
    newOpenTag = newOpenTag.replace(/<svg\b/i, '<svg fill="currentColor"');

    svgText = svgText.replace(openTag, newOpenTag);

    // 让图标颜色跟随 currentColor：把所有写死的 fill 改为 currentColor（保留 none 和渐变引用）
    svgText = svgText.replace(
      /\sfill\s*=\s*["']([^"']*)["']/gi,
      (match, value) => {
        const v = String(value).trim();
        if (v === 'none' || v.toLowerCase().startsWith('url(')) return match;
        return ' fill="currentColor"';
      }
    );

    return svgText;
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
    const requestOptions: any = {
      url,
      method: 'GET',
      header: {
        'Content-Type': 'image/svg+xml',
      },
      success: (res: any) => {
        if (res.statusCode !== 200 || !res.data) {
          console.warn('加载远程 SVG 失败: 状态码', res.statusCode, res.data);
          onlineSvgContent.value = '';
          return;
        }
        const svgText = toSvgText(res.data);
        const normalized = normalizeSvg(svgText);
        if (!normalized) {
          console.warn('远程 SVG 解析失败:', svgText.slice(0, 200));
          onlineSvgContent.value = '';
          return;
        }
        svgCache.set(url, normalized);
        onlineSvgContent.value = normalized;
      },
      fail: (err: any) => {
        console.error('加载远程 SVG 失败:', err);
        onlineSvgContent.value = '';
      },
    };
    // #ifndef H5
    // 非 H5 端以 ArrayBuffer 接收，避免 json 自动解析/编码导致 SVG 文本异常
    requestOptions.responseType = 'arraybuffer';
    // #endif
    uni.request(requestOptions);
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

  // 为线上 SVG 计算样式（image 模式：背景图方案）
  const onlineSvgStyle = computed(() => {
    const style: Record<string, string> = {};

    // 应用尺寸（作用于外层 view）
    const sizeVal = parseFloat(props.size.toString()) || 16;
    const pxVal = typeof sizeVal === 'number' ? `${sizeVal}px` : sizeVal;
    style['width'] = pxVal;
    style['height'] = pxVal;
    style['display'] = 'inline-block';

    // 直接用背景图加载远程 SVG（App 的 WebView 中 mask-image 远程遮罩会失效，
    // 失效时 backgroundColor 会铺满整个元素，表现为白色纯色块）
    const imageUrl = onlineSvgUrl.value;
    const bgUrl = `url("${imageUrl}")`;
    style['backgroundImage'] = bgUrl;
    style['backgroundSize'] = '100% 100%';
    style['backgroundRepeat'] = 'no-repeat';
    style['backgroundPosition'] = 'center';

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
