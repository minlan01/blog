<template>
  <div class="bg" aria-hidden="true"></div>
</template>

<style scoped>
.bg {
  position: fixed;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(ellipse at 86% 0%, var(--accent-tint-06), transparent 62%);
}
.bg::before {
  content: '';
  position: absolute;
  inset: 0;
  opacity: .36;
  background-image: linear-gradient(var(--color-border) 1px, transparent 1px), linear-gradient(90deg, var(--color-border) 1px, transparent 1px);
  background-size: 64px 64px;
  mask-image: linear-gradient(#000, transparent 700px);
}
</style>
