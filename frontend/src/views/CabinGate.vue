<script setup lang="ts">
// 站点根路径是小屋：public/cabin 里构建出的独立文档，不经过 vue-router。
// SPA 一落到 "/" 就整页跳过去。若 4 秒内被送回来第二次，说明根文档没接住
// （本地预览没打包，或线上 nginx 没配根路径），这时停下给出入口，而不是无限刷新。
const KEY = 'cabin-gate'
const now = Date.now()
let looped = true
try {
  looped = now - Number(sessionStorage.getItem(KEY) || 0) < 4000
  if (!looped) {
    sessionStorage.setItem(KEY, String(now))
    location.replace('/')
  }
} catch {
  looped = true
}
</script>

<template>
  <section v-if="looped" class="gate">
    <h1>小屋</h1>
    <p>首页没能自动打开。</p>
    <a href="/">进入小屋</a>
    <RouterLink to="/posts">全部文章</RouterLink>
  </section>
</template>

<style scoped>
.gate {
  min-height: 60vh;
  display: grid;
  gap: 12px;
  place-content: center;
  justify-items: center;
  text-align: center;
}
</style>
