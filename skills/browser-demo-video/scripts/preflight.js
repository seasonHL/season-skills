import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
const options = process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH}
  : process.env.BROWSER_CHANNEL ? {channel:process.env.BROWSER_CHANNEL} : {};
for (const exe of ['ffmpeg','ffprobe']) {
  execFileSync(exe, ['-version'], {stdio:'ignore'});
}
const filters = execFileSync(process.env.FFMPEG_LIBASS || 'ffmpeg', ['-hide_banner','-filters'], {encoding:'utf8'});
console.log(filters.includes(' ass ') ? 'Styled subtitles available' : 'Use --soft or supply FFmpeg with libass');
const browser = await chromium.launch(options);
console.log('Chromium', browser.version());
await browser.close();
