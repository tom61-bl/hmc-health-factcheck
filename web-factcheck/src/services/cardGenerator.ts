import QRCode from 'qrcode';
import type { CardPosterMode, FactCheckResult } from '../types/factcheck';

const CARD_WIDTH = 1080;
const CARD_HEIGHT = 1440;
const FALLBACK_PUBLIC_URL = 'https://tom61-bl.github.io/hmc-health-factcheck/';

function getPublicAppUrl(): string {
  if (typeof window === 'undefined') return FALLBACK_PUBLIC_URL;
  const { protocol, hostname, origin, pathname } = window.location;
  if (
    protocol === 'https:' &&
    hostname !== 'localhost' &&
    hostname !== '127.0.0.1'
  ) {
    const cleanPath = pathname.endsWith('/') ? pathname : `${pathname}/`;
    return `${origin}${cleanPath}`;
  }
  return FALLBACK_PUBLIC_URL;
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
  fontStack: string,
  subtitle: string,
  disclaimer: string,
): Promise<void> {
  const footerY = 1236;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, footerY, CARD_WIDTH, CARD_HEIGHT - footerY);
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, footerY, CARD_WIDTH, 2);

  const logo = await loadImage('./assets/hmc-logo.png');
  const logoSize = 108;
  const logoX = 56;
  const logoY = footerY + 46;

  if (logo) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(logoX + logoSize / 2, logoY + logoSize / 2, logoSize / 2 + 2, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.drawImage(logo, logoX, logoY, logoSize, logoSize);
    ctx.restore();
  }

  // Right-side real scannable QR code
  const qrSize = 122;
  const qrX = CARD_WIDTH - qrSize - 56;
  const qrY = footerY + 26;
  try {
    const qrDataUrl = await QRCode.toDataURL(getPublicAppUrl(), {
      width: qrSize * 2,
      margin: 1,
      color: {
        dark: '#063B70',
        light: '#FFFFFF',
      },
    });
    const qrImg = await loadImage(qrDataUrl);
    if (qrImg) {
      drawRoundedRect(ctx, qrX - 6, qrY - 6, qrSize + 12, qrSize + 12, 14);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#BFDBFE';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

      ctx.fillStyle = '#063B70';
      ctx.font = `700 18px ${fontStack}`;
      ctx.textAlign = 'center';
      ctx.fillText('扫码免费识谣', qrX + qrSize / 2, qrY + qrSize + 24);
      ctx.textAlign = 'left';
    }
  } catch {
    // Fallback silently if QR generation fails
  }

  // Center text constrained to stay well clear of the QR box
  const textX = logoX + logoSize + 24;
  const maxTextWidth = qrX - textX - 24;

  ctx.fillStyle = '#063B70';
  ctx.font = `800 30px ${fontStack}`;
  ctx.fillText('杭州医学院护理青年 · 1925–2026 求真博爱', textX, footerY + 72);

  ctx.fillStyle = '#475569';
  ctx.font = `600 22px ${fontStack}`;
  const subLines = wrapChineseText(ctx, subtitle, maxTextWidth, 1);
  ctx.fillText(subLines[0] ?? subtitle, textX, footerY + 110);

  ctx.fillStyle = '#64748B';
  ctx.font = `500 19px ${fontStack}`;
  const discLines = wrapChineseText(ctx, disclaimer, maxTextWidth, 2);
  discLines.forEach((line, idx) => {
    ctx.fillText(line, textX, footerY + 144 + idx * 26);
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

  const palette = isRumor
    ? {
        primary: '#D92D20',
        primaryDeep: '#991B1B',
        softBg: '#FEF2F2',
        softBorder: '#FECACA',
        stampText: '辟谣警示',
        cardName: '清朗辟谣卡',
      }
    : isScience
      ? {
          primary: '#0B5AA2',
          primaryDeep: '#063B70',
          softBg: '#EEF6FC',
          softBorder: '#BFDBFE',
          stampText: '科学推荐',
          cardName: '清朗科普卡',
        }
      : {
          primary: '#B45309',
          primaryDeep: '#78350F',
          softBg: '#FFFBEB',
          softBorder: '#FDE68A',
          stampText: '待核实',
          cardName: '清朗核查卡',
        };

  const fontStack = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif';

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  const headerGrad = ctx.createLinearGradient(0, 0, CARD_WIDTH, 260);
  headerGrad.addColorStop(0, palette.primaryDeep);
  headerGrad.addColorStop(1, palette.primary);
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, CARD_WIDTH, 250);

  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.arc(960, 40, 170, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(1020, 210, 95, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, 64, 52, 420, 56, 28);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 28px ${fontStack}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(`“护”眼识谣 · ${palette.cardName}`, 94, 81);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 58px ${fontStack}`;
  ctx.fillText(result.verdictBadge, 64, 172);

  // Right mascot sticker badge (replaces plain text stamp with live chibi mascot!)
  const elderMascotPath = isRumor
    ? './assets/mascot/rumor.png'
    : isScience
      ? './assets/mascot/science.png'
      : './assets/mascot/thinking.png';
  const elderMascot = await loadImage(elderMascotPath);

  ctx.save();
  ctx.beginPath();
  ctx.arc(926, 126, 86, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 4;
  ctx.stroke();
  if (elderMascot) {
    ctx.drawImage(elderMascot, 848, 48, 156, 156);
  }
  ctx.restore();

  let cursorY = 286;
  drawRoundedRect(ctx, 56, cursorY, CARD_WIDTH - 112, 184, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#64748B';
  ctx.font = `700 28px ${fontStack}`;
  ctx.fillText('网传说法 / 核查主题', 92, cursorY + 46);

  ctx.fillStyle = '#0F172A';
  ctx.font = `700 36px ${fontStack}`;
  const queryLines = wrapChineseText(ctx, `“${result.query}”`, CARD_WIDTH - 190, 2);
  queryLines.forEach((line, idx) => {
    ctx.fillText(line, 92, cursorY + 100 + idx * 48);
  });

  cursorY += 212;
  drawRoundedRect(ctx, 56, cursorY, CARD_WIDTH - 112, 188, 28);
  ctx.fillStyle = palette.softBg;
  ctx.fill();
  ctx.strokeStyle = palette.softBorder;
  ctx.lineWidth = 3;
  ctx.stroke();

  drawRoundedRect(ctx, 56, cursorY, 16, 188, 8);
  ctx.fillStyle = palette.primary;
  ctx.fill();

  ctx.fillStyle = palette.primaryDeep;
  ctx.font = `800 30px ${fontStack}`;
  ctx.fillText(isRumor ? '⚠ 核心辟谣结论' : isScience ? '✓ 核心科学结论' : 'ℹ 循证核查提示', 100, cursorY + 46);

  ctx.fillStyle = '#0F172A';
  ctx.font = `800 40px ${fontStack}`;
  const headlineLines = wrapChineseText(ctx, result.verdictHeadline, CARD_WIDTH - 200, 2);
  headlineLines.forEach((line, idx) => {
    ctx.fillText(line, 100, cursorY + 104 + idx * 54);
  });

  cursorY += 208;
  const pointsBoxHeight = 406;
  drawRoundedRect(ctx, 56, cursorY, CARD_WIDTH - 112, pointsBoxHeight, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = palette.primary;
  ctx.font = `800 32px ${fontStack}`;
  ctx.fillText('长辈记住这 3 句话', 92, cursorY + 48);

  const points = result.cardSummaryPoints.slice(0, 3);
  let pointY = cursorY + 106;
  points.forEach((pt, idx) => {
    ctx.beginPath();
    ctx.arc(114, pointY + 4, 24, 0, Math.PI * 2);
    ctx.fillStyle = palette.primary;
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 28px ${fontStack}`;
    ctx.textAlign = 'center';
    ctx.fillText(String(idx + 1), 114, pointY + 6);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#0F172A';
    ctx.font = `700 36px ${fontStack}`;
    const wrapped = wrapChineseText(ctx, pt, CARD_WIDTH - 252, 2);
    wrapped.forEach((line, lineIdx) => {
      ctx.fillText(line, 158, pointY + 4 + lineIdx * 46);
    });

    pointY += 102;
  });

  cursorY += pointsBoxHeight + 18;
  const sourceText = result.sources
    .slice(0, 2)
    .map((s) => `${s.organization}《${s.title}》`)
    .join(' · ');

  drawRoundedRect(ctx, 56, cursorY, CARD_WIDTH - 112, 74, 20);
  ctx.fillStyle = '#EEF6FC';
  ctx.fill();
  ctx.strokeStyle = '#BFDBFE';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#063B70';
  ctx.font = `700 25px ${fontStack}`;
  const srcLines = wrapChineseText(ctx, `权威出处：${sourceText}`, CARD_WIDTH - 180, 1);
  ctx.fillText(srcLines[0] ?? '权威出处：国家卫健委 / 中华医学会循证指南', 90, cursorY + 38);

  await drawSharedFooter(
    ctx,
    fontStack,
    '《“护”眼识谣》双智能体循证健康辟谣与亲情沟通系统',
    '免责声明：本卡由 AI 循证辅助生成，仅作健康科普参考，不能替代执业医师临床诊疗与处方。',
  );

  return canvas.toDataURL('image/png');
}

async function renderYouthBattleCard(
  result: FactCheckResult,
  guardedCount: number,
): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const isRumor = result.verdict === 'rumor';
  const fontStack = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif';
  const accent = isRumor ? '#D92D20' : '#0B5AA2';
  const accentDeep = isRumor ? '#991B1B' : '#063B70';

  // Soft modern canvas backdrop
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Header gradient
  const grad = ctx.createLinearGradient(0, 0, CARD_WIDTH, 280);
  grad.addColorStop(0, '#063B70');
  grad.addColorStop(1, accent);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CARD_WIDTH, 260);

  ctx.textBaseline = 'middle';

  // Top hashtag pill
  drawRoundedRect(ctx, 64, 46, 560, 52, 26);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 25px ${fontStack}`;
  ctx.fillText('#大学生网络文化节#  #争做校园好网民#', 90, 73);

  // Title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 52px ${fontStack}`;
  ctx.fillText('今日家族群护谣战报', 64, 144);

  ctx.fillStyle = 'rgba(255,255,255,0.94)';
  ctx.font = `600 25px ${fontStack}`;
  const hookLines = wrapChineseText(ctx, result.contrast.socialShareHook, 730, 2);
  hookLines.forEach((line, idx) => {
    ctx.fillText(line, 64, 198 + idx * 34);
  });

  // Guarded count + Celebrate Mascot sticker on top right
  const youthMascot = await loadImage('./assets/mascot/celebrate.png');
  ctx.save();
  ctx.beginPath();
  ctx.arc(924, 130, 92, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.fill();
  if (youthMascot) {
    ctx.drawImage(youthMascot, 842, 46, 164, 164);
  }
  ctx.restore();

  drawRoundedRect(ctx, 646, 46, 174, 52, 26);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.20)';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 24px ${fontStack}`;
  ctx.textAlign = 'center';
  ctx.fillText(`护家 ×${Math.max(1, guardedCount)}`, 733, 73);
  ctx.textAlign = 'left';

  // Block 1: The Blunt Fail Trap (Red contrast card)
  let y = 294;
  drawRoundedRect(ctx, 56, y, CARD_WIDTH - 112, 290, 28);
  ctx.fillStyle = '#FEF2F2';
  ctx.fill();
  ctx.strokeStyle = '#FECACA';
  ctx.lineWidth = 3;
  ctx.stroke();

  drawRoundedRect(ctx, 88, y + 30, 340, 48, 24);
  ctx.fillStyle = '#D92D20';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 25px ${fontStack}`;
  ctx.fillText('💥 千万别这么回（硬刚翻车）', 108, y + 54);

  ctx.fillStyle = '#0F172A';
  ctx.font = `700 32px ${fontStack}`;
  const bluntLines = wrapChineseText(ctx, `“${result.contrast.bluntMessage}”`, CARD_WIDTH - 200, 2);
  bluntLines.forEach((line, idx) => {
    ctx.fillText(line, 90, y + 122 + idx * 46);
  });

  // Consequence strip
  drawRoundedRect(ctx, 88, y + 206, CARD_WIDTH - 176, 58, 16);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.fillStyle = '#991B1B';
  ctx.font = `700 24px ${fontStack}`;
  const consLines = wrapChineseText(ctx, `翻车后果：${result.contrast.bluntConsequence}`, CARD_WIDTH - 220, 1);
  ctx.fillText(consLines[0] ?? '', 110, y + 236);

  // Block 2: High-EQ Mouthpiece Win (WeChat Green + HMC Blue)
  y += 318;
  drawRoundedRect(ctx, 56, y, CARD_WIDTH - 112, 466, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#BFDBFE';
  ctx.lineWidth = 3;
  ctx.stroke();

  drawRoundedRect(ctx, 88, y + 30, 410, 48, 24);
  ctx.fillStyle = '#0B5AA2';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 25px ${fontStack}`;
  ctx.fillText('✨ “护”眼嘴替拿捏版（不吵架）', 110, y + 54);

  // WeChat green bubble
  drawRoundedRect(ctx, 88, y + 104, CARD_WIDTH - 176, 214, 24);
  ctx.fillStyle = '#95EC69';
  ctx.fill();

  ctx.fillStyle = '#111827';
  ctx.font = `700 30px ${fontStack}`;
  const eqLines = wrapChineseText(
    ctx,
    result.wechatReplies.metaphor.message,
    CARD_WIDTH - 230,
    4,
  );
  eqLines.forEach((line, idx) => {
    ctx.fillText(line, 118, y + 144 + idx * 44);
  });

  // Parent warm reply bubble
  drawRoundedRect(ctx, 88, y + 340, CARD_WIDTH - 176, 98, 20);
  ctx.fillStyle = '#EEF6FC';
  ctx.fill();
  ctx.strokeStyle = '#BFDBFE';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#063B70';
  ctx.font = `800 24px ${fontStack}`;
  ctx.fillText('老妈秒回：', 114, y + 372);
  ctx.fillStyle = '#0F172A';
  ctx.font = `700 27px ${fontStack}`;
  const parentLines = wrapChineseText(ctx, result.contrast.parentWarmReply, CARD_WIDTH - 230, 1);
  ctx.fillText(parentLines[0] ?? '', 114, y + 412);

  // Bottom verdict pill bar
  y += 492;
  drawRoundedRect(ctx, 56, y, CARD_WIDTH - 112, 92, 22);
  ctx.fillStyle = isRumor ? '#FEF2F2' : '#EEF6FC';
  ctx.fill();
  ctx.strokeStyle = isRumor ? '#FECACA' : '#BFDBFE';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = accentDeep;
  ctx.font = `800 28px ${fontStack}`;
  const verdictLine = wrapChineseText(
    ctx,
    `循证判定【${result.verdictBadge}】：${result.verdictHeadline}`,
    CARD_WIDTH - 170,
    1,
  );
  ctx.fillText(verdictLine[0] ?? '', 88, y + 48);

  await drawSharedFooter(
    ctx,
    fontStack,
    '第九届全国大学生网络文化节 · 青年护谣打卡战报',
    '既用权威循证守住健康底线，也用高情商沟通守护亲情温度（科普参考不替代诊疗）。',
  );

  return canvas.toDataURL('image/png');
}

export async function renderFactCheckCardDataUrl(
  result: FactCheckResult,
  mode: CardPosterMode = 'elder',
  guardedCount = 1,
): Promise<string> {
  if (mode === 'youth') {
    return renderYouthBattleCard(result, guardedCount);
  }
  return renderElderCard(result);
}
