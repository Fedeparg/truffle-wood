import { defineConfig } from 'vite';
export default defineConfig({
  build: { target: 'esnext', rollupOptions: { input: { main: 'index.html', cookies: 'cookies/index.html', grandma: 'grandma/index.html', truffles: 'truffles/index.html', pigs: 'truffles/pig.html', babylon: 'truffles/babylon.html', pigsbjs: 'truffles/pig-bjs.html', pigsound: 'truffles/pig-sound.html', music: 'truffles/music.html', piganim: 'truffles/pig-anim.html', worldtest: 'truffles/world-test.html' } } },
});
