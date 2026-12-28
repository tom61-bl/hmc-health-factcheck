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

function drawSoftWatermark(
  ctx: CanvasRenderingContext2D,
  text: string,
  fontStack: string,
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.042)';
  ctx.font = `700 28px ${fontStack}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let y = 300; y < 1220; y += 220) {
    for (let x = 160; x < CARD_WIDTH; x += 360) {
      ctx.save();
      ctx.translate(x + (y % 440 === 300 ? 0 : 120), y);
      ctx.rotate(-0.32);
      ctx.fillText(text, 0, 0);
      ctx.restore();
    }
  }
  ctx.restore();
  ctx.textAlign = 'left';
}

function drawSoftFloatCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill = '#FFFFFF',
): void {
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.065)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 8;
  drawRoundedRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

async function renderElderCard(result: FactCheckResult): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const isRumor = result.verdict === 'rumor';
  const isScience = result.verdict === 'science';
  const accent = isRumor ? '#D92D20' : isScience ? '#0B5AA2' : '#D97706';
  const accentDark = isRumor ? '#B42318' : isScience ? '#063B70' : '#B45309';
  const pageBg = isRumor ? '#FAF4F4' : isScience ? '#F3F6FB' : '#FAF7F0';
  const badgeTint = isRumor ? '#FEE4E2' : isScience ? '#E0EEFA' : '#FEF3C7';
  const fontStack = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif';

  // 1. Soft pastel background (no harsh grid lines!)
  ctx.fillStyle = pageBg;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  ctx.textBaseline = 'middle';

  // 2. Top Saturated Curved Banner (Dingxiang-style hero header)
  ctx.save();
  const grad = ctx.createLinearGradient(0, 0, CARD_WIDTH, 280);
  grad.addColorStop(0, accent);
  grad.addColorStop(1, accentDark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(CARD_WIDTH, 0);
  ctx.lineTo(CARD_WIDTH, 250);
  ctx.quadraticCurveTo(CARD_WIDTH / 2, 296, 0, 250);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Top-center authority pill
  const topPillText = `杭州医学院循证 · ${result.sources.length} 篇权威原文印证`;
  ctx.font = `700 22px ${fontStack}`;
  const pillW = Math.min(540, ctx.measureText(topPillText).width + 52);
  drawRoundedRect(ctx, (CARD_WIDTH - pillW) / 2, 34, pillW, 42, 21);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.fillText(topPillText, CARD_WIDTH / 2, 55);

  // Giant Centered Verdict Title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 54px ${fontStack}`;
  const badgeTitle = wrapChineseText(ctx, result.verdictBadge, CARD_WIDTH - 120, 1)[0] ?? result.verdictBadge;
  ctx.fillText(badgeTitle, CARD_WIDTH / 2, 126);

  // Clean Centered Query Subtitle
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.font = `600 27px ${fontStack}`;
  const querySub = wrapChineseText(ctx, `网传说法：“${result.query}”`, CARD_WIDTH - 130, 1)[0] ?? '';
  ctx.fillText(querySub, CARD_WIDTH / 2, 192);
  ctx.textAlign = 'left';

  // Subtle diagonal watermark on body canvas
  drawSoftWatermark(ctx, '杭州医学院 · “护”眼识谣', fontStack);

  // 3. Hero Conclusion Float Card (overlaps curved header gracefully)
  const heroY = 240;
  const heroH = 208;
  drawSoftFloatCard(ctx, 48, heroY, CARD_WIDTH - 96, heroH, 28, '#FFFFFF');

  // Top-center integrated ribbon tab
  const ribW = 310;
  const ribX = (CARD_WIDTH - ribW) / 2;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ribX, heroY);
  ctx.lineTo(ribX + ribW, heroY);
  ctx.lineTo(ribX + ribW - 18, heroY + 42);
  ctx.quadraticCurveTo(ribX + ribW - 22, heroY + 46, ribX + ribW - 30, heroY + 46);
  ctx.lineTo(ribX + 30, heroY + 46);
  ctx.quadraticCurveTo(ribX + 22, heroY + 46, ribX + 18, heroY + 42);
  ctx.closePath();
  ctx.fillStyle = isRumor ? '#F04438' : isScience ? '#0B5AA2' : '#F59E0B';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 22px ${fontStack}`;
  ctx.textAlign = 'center';
  ctx.fillText(
    isRumor ? '✕ 一句话避开大坑' : isScience ? '✔ 一句话看懂真相' : '● 理性看待提醒',
    CARD_WIDTH / 2,
    heroY + 23,
  );
  ctx.restore();
  ctx.textAlign = 'left';

  // Conclusion headline + frameless peeking mascot
  ctx.fillStyle = '#14181F';
  ctx.font = `900 35px ${fontStack}`;
  const headlineLines = wrapChineseText(ctx, result.verdictHeadline, 710, 3);
  headlineLines.forEach((line, idx) => {
    ctx.fillText(line, 84, heroY + 86 + idx * 46);
  });

  const mascotPath = isRumor
    ? './assets/mascot/rumor.png'
    : isScience
      ? './assets/mascot/science.png'
      : './assets/mascot/thinking.png';
  const mascot = await loadImage(mascotPath);
  if (mascot) {
    ctx.drawImage(mascot, 824, heroY + 28, 172, 172);
  }

  // 4. Three Independent Dingxiang-Style Action Cards (Left soft circle icon + Right bold title & elderly body)
  const cardLabels = isRumor
    ? [
        { title: '第一，别照着做', icon: '✕', bg: '#FEE4E2', fg: '#D92D20' },
        { title: '第二，原理在这', icon: '!', bg: '#FEF3C7', fg: '#D97706' },
        { title: '第三，稳妥做法', icon: '✔', bg: '#DCFCE7', fg: '#15803D' },
      ]
    : [
        { title: '第一，靠谱在哪', icon: '✔', bg: '#E0EEFA', fg: '#0B5AA2' },
        { title: '第二，科学依据', icon: '★', bg: '#DCFCE7', fg: '#15803D' },
        { title: '第三，日常建议', icon: '♥', bg: '#FEF3C7', fg: '#D97706' },
      ];

  let cardY = 470;
  const cardH = 162;
  const cardGap = 18;

  result.cardSummaryPoints.slice(0, 3).forEach((pt, idx) => {
    const meta = cardLabels[idx] ?? cardLabels[0];
    drawSoftFloatCard(ctx, 48, cardY, CARD_WIDTH - 96, cardH, 26, '#FFFFFF');

    // Left soft pastel circle + bold icon
    const cx = 122;
    const cy = cardY + cardH / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 44, 0, Math.PI * 2);
    ctx.fillStyle = meta.bg;
    ctx.fill();

    ctx.fillStyle = meta.fg;
    ctx.font = `900 40px ${fontStack}`;
    ctx.textAlign = 'center';
    ctx.fillText(meta.icon, cx, cy + 2);
    ctx.textAlign = 'left';

    // Right colored short title + large 31px elderly body
    ctx.fillStyle = meta.fg;
    ctx.font = `800 26px ${fontStack}`;
    ctx.fillText(meta.title, 192, cardY + 42);

    ctx.fillStyle = '#1F2937';
    ctx.font = `700 31px ${fontStack}`;
    const wrapped = wrapChineseText(ctx, pt, CARD_WIDTH - 276, 2);
    wrapped.forEach((line, lIdx) => {
      ctx.fillText(line, 192, cardY + 88 + lIdx * 42);
    });

    cardY += cardH + cardGap;
  });

  // 5. Signature Bottom Pink Clinical Safety Alert Box (Dingxiang-style red-line reminder!)
  const alertY = 1018;
  const alertH = 190;
  drawRoundedRect(ctx, 48, alertY, CARD_WIDTH - 96, alertH, 24);
  ctx.fillStyle = '#FFF0F2';
  ctx.fill();
  ctx.strokeStyle = '#FECDD3';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Red circle exclamation mark + bold alert title
  ctx.beginPath();
  ctx.arc(98, alertY + 46, 17, 0, Math.PI * 2);
  ctx.fillStyle = '#E11D48';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 24px ${fontStack}`;
  ctx.textAlign = 'center';
  ctx.fillText('!', 98, alertY + 47);
  ctx.textAlign = 'left';

  const isHighRiskMed =
    isRumor && /降压药|西柚|柚子|头孢|停药|放血/.test(result.query + result.verdictHeadline);
  ctx.fillStyle = '#E11D48';
  ctx.font = `900 29px ${fontStack}`;
  ctx.fillText(
    isHighRiskMed
      ? '最最关键的：涉及用药安全，别私自停药或硬扛。'
      : '最最关键的：不舒服别硬扛，及时问医生。',
    126,
    alertY + 46,
  );

  // Clean nursing tip + clinical bottom line
  const cleanTip = result.nursingTip.replace(/^杭医护理贴士[：:]\s*/, '');
  const fullAlertBody = `${cleanTip} 老年人与慢病患者涉及调药或症状加重时，请及时前往正规医院就诊。`;
  ctx.fillStyle = '#9F1239';
  ctx.font = `600 24px ${fontStack}`;
  const alertLines = wrapChineseText(ctx, fullAlertBody, CARD_WIDTH - 156, 3);
  alertLines.forEach((line, idx) => {
    ctx.fillText(line, 80, alertY + 92 + idx * 34);
  });

  // Tiny subtle badge tint reference unused check guard
  void badgeTint;

  await drawSharedFooter(
    ctx,
    result,
    fontStack,
    '《“护”眼识谣》不吵架劝住爸妈的高情商亲情嘴替',
    '扫码可看 3 篇权威原文出处 · 本图仅作家庭健康科普参考，不替代临床诊疗。',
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

  drawRoundedRect(ctx, 88, y + 32, 396, 48, 24);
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

  drawRoundedRect(ctx, 88, y + 32, 464, 48, 24);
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
