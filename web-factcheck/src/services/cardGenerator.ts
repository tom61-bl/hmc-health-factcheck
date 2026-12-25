import QRCode from 'qrcode';
import type { CardPosterMode, FactCheckResult } from '../types/factcheck';

const CARD_WIDTH = 1080;
const CARD_HEIGHT = 1440;
const FALLBACK_PUBLIC_URL = 'https://tom61-bl.github.io/hmc-health-factcheck/';

function getDeepLinkUrl(result: FactCheckResult): string {
  let base = FALLBACK_PUBLIC_URL;
  if (typeof window !== 'undefined') {
    const { protocol, hostname, origin, pathname } = window.location;
    if (protocol === 'https:' && hostname !== 'localhost' && hostname !== '127.0.0.1') {
      const cleanPath = pathname.endsWith('/') ? pathname : `${pathname}/`;
      base = `${origin}${cleanPath}`;
    }
  }
  if (result.matchedCaseId) {
    return `${base}?topic=${encodeURIComponent(result.matchedCaseId)}`;
  }
  return base;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawEditorialPaperBg(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#FAF8F4';
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Subtle Japanese stationery notebook grid
  ctx.save();
  ctx.strokeStyle = 'rgba(180, 173, 158, 0.22)';
  ctx.lineWidth = 1;
  const step = 48;
  for (let x = step; x < CARD_WIDTH; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, CARD_HEIGHT);
    ctx.stroke();
  }
  for (let y = step; y < CARD_HEIGHT; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(CARD_WIDTH, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTiltedStamp(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  color: string,
  fontStack: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((-7 * Math.PI) / 180);
  drawRoundedRect(ctx, -108, -34, 216, 68, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.stroke();

  drawRoundedRect(ctx, -100, -26, 200, 52, 8);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.font = `900 32px ${fontStack}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 2);
  ctx.restore();
  ctx.textAlign = 'left';
}

const NO_LINE_START_CHARS = new Set([
  '、',
  '，',
  '。',
  '；',
  '：',
  '！',
  '？',
  '”',
  '’',
  '》',
  '）',
  '】',
  ',',
  '.',
  '!',
  '?',
]);

function wrapChineseText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const lines: string[] = [];
  let current = '';

  for (const char of text) {
    if (char === '\n') {
      lines.push(current);
      current = '';
      if (lines.length >= maxLines) break;
      continue;
    }
    const candidate = current + char;
    if (ctx.measureText(candidate).width > maxWidth && current.length > 0) {
      if (NO_LINE_START_CHARS.has(char) && current.length > 1) {
        lines.push(current + char);
        current = '';
      } else {
        lines.push(current);
        current = char;
      }
      if (lines.length >= maxLines) break;
    } else {
      current = candidate;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  } else if (current && lines.length === maxLines) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = last.slice(0, Math.max(0, last.length - 1)) + '…';
  }

  return lines;
}

async function drawSharedFooter(
  ctx: CanvasRenderingContext2D,
  result: FactCheckResult,
  fontStack: string,
  subtitle: string,
  disclaimer: string,
): Promise<void> {
  const footerY = 1236;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, footerY, CARD_WIDTH, CARD_HEIGHT - footerY);
  ctx.fillStyle = '#14181F';
  ctx.fillRect(56, footerY, CARD_WIDTH - 112, 3);

  const logo = await loadImage('./assets/hmc-logo.png');
  const logoSize = 104;
  const logoX = 56;
  const logoY = footerY + 48;

  if (logo) {
    ctx.save();
    ctx.drawImage(logo, logoX, logoY, logoSize, logoSize);
    ctx.restore();
  }

  // Deep-link scannable QR code (opens directly to ?topic=...)
  const qrSize = 120;
  const qrX = CARD_WIDTH - qrSize - 56;
  const qrY = footerY + 28;
  try {
    const qrDataUrl = await QRCode.toDataURL(getDeepLinkUrl(result), {
      width: qrSize * 2,
      margin: 1,
      color: { dark: '#14181F', light: '#FFFFFF' },
    });
    const qrImg = await loadImage(qrDataUrl);
    if (qrImg) {
      drawRoundedRect(ctx, qrX - 6, qrY - 6, qrSize + 12, qrSize + 12, 12);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#DDDAD2';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

      ctx.fillStyle = '#14181F';
      ctx.font = `700 18px ${fontStack}`;
      ctx.textAlign = 'center';
      ctx.fillText('扫码直达本条', qrX + qrSize / 2, qrY + qrSize + 24);
      ctx.textAlign = 'left';
    }
  } catch {
    // Ignore QR error
  }

  const textX = logoX + logoSize + 24;
  const maxTextWidth = qrX - textX - 24;

  ctx.fillStyle = '#063B70';
  ctx.font = `800 29px ${fontStack}`;
  ctx.fillText('杭州医学院护理青年 · 1925–2026 求真博爱', textX, footerY + 72);

  ctx.fillStyle = '#374151';
  ctx.font = `600 22px ${fontStack}`;
  const subLines = wrapChineseText(ctx, subtitle, maxTextWidth, 1);
  ctx.fillText(subLines[0] ?? subtitle, textX, footerY + 110);

  ctx.fillStyle = '#6B7280';
  ctx.font = `500 19px ${fontStack}`;
  const discLines = wrapChineseText(ctx, disclaimer, maxTextWidth, 2);
  discLines.forEach((line, idx) => {
    ctx.fillText(line, textX, footerY + 144 + idx * 25);
  });
}

async function renderElderCard(result: FactCheckResult): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const isRumor = result.verdict === 'rumor';
  const isScience = result.verdict === 'science';
  const accent = isRumor ? '#C81E1E' : isScience ? '#0B5AA2' : '#B45309';
  const softBg = isRumor ? '#FDF2F2' : isScience ? '#EEF5FB' : '#FFFBEB';
  const softBorder = isRumor ? '#F8CACA' : isScience ? '#C5DCF2' : '#FDE68A';
  const stampText = isRumor ? '高危拦截' : isScience ? '科学靠谱' : '暂未收录';
  const fontStack = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif';

  drawEditorialPaperBg(ctx);
  ctx.textBaseline = 'middle';

  // Top Newspaper Masthead Bar
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, CARD_WIDTH, 18);

  ctx.fillStyle = '#525B6B';
  ctx.font = `700 24px ${fontStack}`;
  ctx.fillText('“护”眼识谣 · 家庭大字健康快报', 56, 62);

  ctx.fillStyle = accent;
  ctx.font = `800 24px ${fontStack}`;
  ctx.textAlign = 'right';
  ctx.fillText(result.category, CARD_WIDTH - 56, 62);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#14181F';
  ctx.fillRect(56, 92, CARD_WIDTH - 112, 3);

  // Giant Editorial Headline + Frameless Mascot Peeking on Right
  const mascotPath = isRumor
    ? './assets/mascot/rumor.png'
    : isScience
      ? './assets/mascot/science.png'
      : './assets/mascot/thinking.png';
  const mascot = await loadImage(mascotPath);

  ctx.fillStyle = accent;
  ctx.font = `900 62px ${fontStack}`;
  ctx.fillText(result.verdictBadge, 56, 158);

  ctx.fillStyle = '#14181F';
  ctx.font = `800 40px ${fontStack}`;
  const headlineLines = wrapChineseText(ctx, result.verdictHeadline, 700, 3);
  headlineLines.forEach((line, idx) => {
    ctx.fillText(line, 56, 238 + idx * 54);
  });

  if (mascot) {
    ctx.drawImage(mascot, 795, 118, 225, 225);
  }
  drawTiltedStamp(ctx, 895, 368, stampText, accent, fontStack);

  // Original Claim Quote Strip
  const quoteY = 420;
  drawRoundedRect(ctx, 56, quoteY, CARD_WIDTH - 112, 134, 20);
  ctx.fillStyle = softBg;
  ctx.fill();
  ctx.strokeStyle = softBorder;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.font = `800 24px ${fontStack}`;
  ctx.fillText('网传说法', 88, quoteY + 38);

  ctx.fillStyle = '#14181F';
  ctx.font = `700 32px ${fontStack}`;
  const qLines = wrapChineseText(ctx, `“${result.query}”`, CARD_WIDTH - 184, 2);
  qLines.forEach((line, idx) => {
    ctx.fillText(line, 88, quoteY + 80 + idx * 42);
  });

  // 3 Ultra-Readable Elderly Key Points (Editorial Numbering)
  const listY = 586;
  drawRoundedRect(ctx, 56, listY, CARD_WIDTH - 112, 506, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#14181F';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#14181F';
  ctx.font = `900 34px ${fontStack}`;
  ctx.fillText('长辈记住这 3 句话', 92, listY + 54);

  ctx.fillStyle = '#E6E3DC';
  ctx.fillRect(92, listY + 86, CARD_WIDTH - 184, 2);

  let py = listY + 144;
  result.cardSummaryPoints.slice(0, 3).forEach((pt, idx) => {
    ctx.fillStyle = accent;
    ctx.font = `900 46px ${fontStack}`;
    ctx.fillText(`0${idx + 1}`, 92, py + 12);

    ctx.fillStyle = '#14181F';
    ctx.font = `700 36px ${fontStack}`;
    const wrapped = wrapChineseText(ctx, pt, CARD_WIDTH - 266, 2);
    wrapped.forEach((line, lIdx) => {
      ctx.fillText(line, 178, py + lIdx * 48);
    });

    py += 124;
  });

  // Authority Source Line
  const srcY = 1120;
  const sourceText = result.sources
    .slice(0, 2)
    .map((s) => `${s.organization}《${s.title}》`)
    .join(' · ');
  drawRoundedRect(ctx, 56, srcY, CARD_WIDTH - 112, 82, 16);
  ctx.fillStyle = '#EEF5FB';
  ctx.fill();
  ctx.strokeStyle = '#C5DCF2';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#063B70';
  ctx.font = `700 25px ${fontStack}`;
  const srcLines = wrapChineseText(ctx, `循证依据：${sourceText}`, CARD_WIDTH - 172, 1);
  ctx.fillText(srcLines[0] ?? '循证依据：国家卫健委 / 权威临床指南', 86, srcY + 42);

  await drawSharedFooter(
    ctx,
    result,
    fontStack,
    '《“护”眼识谣》不吵架劝住爸妈的高情商亲情嘴替',
    '免责声明：本卡仅作家庭健康科普参考，不替代执业医师临床诊疗与处方。',
  );

  return canvas.toDataURL('image/png');
}

async function renderYouthBattleCard(result: FactCheckResult): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const isRumor = result.verdict === 'rumor';
  const accent = isRumor ? '#C81E1E' : '#0B5AA2';
  const fontStack = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif';

  drawEditorialPaperBg(ctx);
  ctx.textBaseline = 'middle';

  // Top bold stripe
  ctx.fillStyle = '#14181F';
  ctx.fillRect(0, 0, CARD_WIDTH, 18);

  // Editorial Masthead
  ctx.fillStyle = '#525B6B';
  ctx.font = `700 24px ${fontStack}`;
  ctx.fillText('#大学生网络文化节#  #争做校园好网民#', 56, 64);

  // Extreme-Contrast Magazine Headline
  ctx.fillStyle = '#C81E1E';
  ctx.font = `900 58px ${fontStack}`;
  ctx.fillText('硬刚冷战 ✕', 56, 144);

  ctx.fillStyle = '#0B5AA2';
  ctx.font = `900 58px ${fontStack}`;
  ctx.fillText('温柔拿捏 ✓', 410, 144);

  ctx.fillStyle = '#14181F';
  ctx.font = `700 28px ${fontStack}`;
  const hookLines = wrapChineseText(ctx, result.contrast.socialShareHook, 720, 2);
  hookLines.forEach((line, idx) => {
    ctx.fillText(line, 56, 214 + idx * 38);
  });

  // Frameless Mascot peeking cleanly on top right
  const mascot = await loadImage('./assets/mascot/celebrate.png');
  if (mascot) {
    ctx.drawImage(mascot, 795, 58, 220, 220);
  }

  ctx.fillStyle = '#14181F';
  ctx.fillRect(56, 286, CARD_WIDTH - 112, 3);

  // Block 1: Blunt Fail Card
  let y = 320;
  drawRoundedRect(ctx, 56, y, CARD_WIDTH - 112, 300, 24);
  ctx.fillStyle = '#FDF2F2';
  ctx.fill();
  ctx.strokeStyle = '#F8CACA';
  ctx.lineWidth = 3;
  ctx.stroke();

  drawRoundedRect(ctx, 88, y + 32, 340, 48, 24);
  ctx.fillStyle = '#C81E1E';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 25px ${fontStack}`;
  ctx.fillText('💥 千万别这么回（硬刚雷区）', 108, y + 56);

  ctx.fillStyle = '#14181F';
  ctx.font = `700 33px ${fontStack}`;
  const bluntLines = wrapChineseText(ctx, `“${result.contrast.bluntMessage}”`, CARD_WIDTH - 200, 2);
  bluntLines.forEach((line, idx) => {
    ctx.fillText(line, 90, y + 126 + idx * 48);
  });

  drawRoundedRect(ctx, 88, y + 214, CARD_WIDTH - 176, 56, 14);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.fillStyle = '#991B1B';
  ctx.font = `700 24px ${fontStack}`;
  const consLines = wrapChineseText(ctx, `常见后果：${result.contrast.bluntConsequence}`, CARD_WIDTH - 220, 1);
  ctx.fillText(consLines[0] ?? '', 110, y + 242);

  // Block 2: High-EQ WeChat Green Bubble
  y += 332;
  drawRoundedRect(ctx, 56, y, CARD_WIDTH - 112, 412, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#14181F';
  ctx.lineWidth = 3;
  ctx.stroke();

  drawRoundedRect(ctx, 88, y + 32, 400, 48, 24);
  ctx.fillStyle = '#0B5AA2';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 25px ${fontStack}`;
  ctx.fillText('✨ “护”眼高情商嘴替（生活比喻）', 108, y + 56);

  drawRoundedRect(ctx, 88, y + 108, CARD_WIDTH - 176, 268, 22);
  ctx.fillStyle = '#95EC69';
  ctx.fill();

  ctx.fillStyle = '#111827';
  ctx.font = `700 32px ${fontStack}`;
  const eqLines = wrapChineseText(ctx, result.wechatReplies.metaphor.message, CARD_WIDTH - 236, 5);
  eqLines.forEach((line, idx) => {
    ctx.fillText(line, 118, y + 150 + idx * 46);
  });

  // Bottom Verdict Ribbon
  y += 440;
  drawRoundedRect(ctx, 56, y, CARD_WIDTH - 112, 102, 18);
  ctx.fillStyle = isRumor ? '#FDF2F2' : '#EEF5FB';
  ctx.fill();
  ctx.strokeStyle = isRumor ? '#F8CACA' : '#C5DCF2';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.font = `800 28px ${fontStack}`;
  const verdictLine = wrapChineseText(
    ctx,
    `循证结论【${result.verdictBadge}】：${result.verdictHeadline}`,
    CARD_WIDTH - 172,
    2,
  );
  verdictLine.forEach((line, idx) => {
    ctx.fillText(line, 86, y + 34 + idx * 36);
  });

  await drawSharedFooter(
    ctx,
    result,
    fontStack,
    '第九届全国大学生网络文化节 · 亲情沟通对比战报',
    '既用权威循证守住健康底线，也用温柔沟通守护亲情温度（科普参考不替代诊疗）。',
  );

  return canvas.toDataURL('image/png');
}

export async function renderFactCheckCardDataUrl(
  result: FactCheckResult,
  mode: CardPosterMode = 'elder',
): Promise<string> {
  if (mode === 'youth') {
    return renderYouthBattleCard(result);
  }
  return renderElderCard(result);
}
