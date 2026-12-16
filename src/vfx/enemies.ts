import Phaser from 'phaser'
import type { EnemyId } from '../combat/enemy'

export function ensureEnemyTextures(scene: Phaser.Scene) {
  const ids: readonly Exclude<EnemyId, 'crawling_man'>[] = [
    'the_nurse',
    'weeping_child',
    'the_collector',
    'hollow_knight',
  ]
  for (const id of ids) {
    const key = `enemy-${id}`
    if (scene.textures.exists(key)) continue
    const tex = scene.textures.createCanvas(key, 420, 420)
    if (!tex) continue
    drawEnemySilhouette(tex.context, id)
    tex.refresh()
  }
}

function drawEnemySilhouette(ctx: CanvasRenderingContext2D, id: Exclude<EnemyId, 'crawling_man'>) {
  ctx.clearRect(0, 0, 420, 420)
  ctx.save()

  // Soft back rim aura
  const aura = ctx.createRadialGradient(210, 195, 25, 210, 210, 170)
  if (id === 'the_nurse') {
    aura.addColorStop(0, 'rgba(155, 185, 165, 0.22)')
  } else if (id === 'weeping_child') {
    aura.addColorStop(0, 'rgba(135, 155, 210, 0.24)')
  } else if (id === 'the_collector') {
    aura.addColorStop(0, 'rgba(215, 170, 105, 0.22)')
  } else {
    aura.addColorStop(0, 'rgba(195, 120, 95, 0.2)')
  }
  aura.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = aura
  ctx.fillRect(0, 0, 420, 420)

  if (id === 'the_nurse') {
    // Tall, gaunt veiled figure holding a rusted scalpel
    ctx.fillStyle = '#151211'
    ctx.beginPath()
    ctx.moveTo(210, 56)
    ctx.quadraticCurveTo(255, 80, 252, 160)
    ctx.lineTo(286, 395)
    ctx.lineTo(134, 395)
    ctx.lineTo(168, 160)
    ctx.quadraticCurveTo(165, 80, 210, 56)
    ctx.fill()

    // Nurse cap / veil rim
    ctx.strokeStyle = '#8b998c'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(176, 86)
    ctx.lineTo(210, 62)
    ctx.lineTo(244, 86)
    ctx.stroke()

    // Pale mask / face
    ctx.fillStyle = '#5c615b'
    ctx.beginPath()
    ctx.ellipse(210, 124, 22, 30, 0, 0, Math.PI * 2)
    ctx.fill()

    // Hollow dark eyes with faint pinpoint
    ctx.fillStyle = '#0c0908'
    ctx.beginPath()
    ctx.ellipse(201, 120, 5, 4, -0.15, 0, Math.PI * 2)
    ctx.ellipse(219, 120, 5, 4, 0.15, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#e8c48b'
    ctx.fillRect(200, 119, 2, 2)
    ctx.fillRect(218, 119, 2, 2)

    // Extended arm & scalpel glint
    ctx.strokeStyle = '#231e1c'
    ctx.lineWidth = 10
    ctx.beginPath()
    ctx.moveTo(244, 185)
    ctx.lineTo(312, 232)
    ctx.stroke()

    ctx.strokeStyle = '#d4cfc2'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(312, 232)
    ctx.lineTo(352, 200)
    ctx.stroke()
  } else if (id === 'weeping_child') {
    // Small hunched figure with tattered sleeves and glowing tear streaks
    ctx.fillStyle = '#121318'
    ctx.beginPath()
    ctx.moveTo(210, 128)
    ctx.quadraticCurveTo(256, 145, 250, 230)
    ctx.lineTo(270, 385)
    ctx.lineTo(150, 385)
    ctx.lineTo(170, 230)
    ctx.quadraticCurveTo(164, 145, 210, 128)
    ctx.fill()

    // Bowed head & hair wisps
    ctx.fillStyle = '#1b1d24'
    ctx.beginPath()
    ctx.ellipse(210, 152, 28, 32, 0, 0, Math.PI * 2)
    ctx.fill()

    // Pale hands partially covering face
    ctx.fillStyle = '#6f788f'
    ctx.beginPath()
    ctx.ellipse(194, 166, 9, 14, -0.3, 0, Math.PI * 2)
    ctx.ellipse(226, 166, 9, 14, 0.3, 0, Math.PI * 2)
    ctx.fill()

    // Glowing tear streaks
    ctx.strokeStyle = '#9bb8f2'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(199, 150)
    ctx.lineTo(195, 198)
    ctx.moveTo(221, 150)
    ctx.lineTo(225, 198)
    ctx.stroke()
  } else if (id === 'the_collector') {
    // Towering broad-shouldered archivist with high collar, lantern, and floating pages
    ctx.fillStyle = '#16110e'
    ctx.beginPath()
    ctx.moveTo(154, 118)
    ctx.lineTo(266, 118)
    ctx.lineTo(304, 395)
    ctx.lineTo(116, 395)
    ctx.closePath()
    ctx.fill()

    // High collar & hat silhouette
    ctx.fillStyle = '#1f1713'
    ctx.beginPath()
    ctx.moveTo(164, 126)
    ctx.lineTo(178, 86)
    ctx.lineTo(242, 86)
    ctx.lineTo(256, 126)
    ctx.fill()

    // Wide-brimmed hat
    ctx.fillStyle = '#100c0a'
    ctx.beginPath()
    ctx.ellipse(210, 74, 54, 10, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillRect(184, 36, 52, 38)

    // Brass monocle / eye glow
    ctx.strokeStyle = '#d9b16c'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(220, 102, 7, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = '#ffd994'
    ctx.fillRect(219, 101, 2, 2)

    // Floating pages / cards around him
    ctx.strokeStyle = '#b59260'
    ctx.fillStyle = '#2a2018'
    ctx.lineWidth = 1.5
    for (const [px, py, rot] of [
      [112, 165, -0.3],
      [302, 155, 0.25],
      [318, 228, -0.18],
    ]) {
      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(rot)
      ctx.fillRect(-10, -14, 20, 28)
      ctx.strokeRect(-10, -14, 20, 28)
      ctx.restore()
    }
  } else {
    // The Hollow Knight: heavy horned armor & halberd
    ctx.fillStyle = '#181414'
    ctx.beginPath()
    ctx.moveTo(132, 140)
    ctx.lineTo(288, 140)
    ctx.lineTo(276, 395)
    ctx.lineTo(144, 395)
    ctx.closePath()
    ctx.fill()

    // Pauldrons
    ctx.fillStyle = '#2b2321'
    ctx.strokeStyle = '#806b62'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.ellipse(148, 154, 36, 24, -0.25, 0, Math.PI * 2)
    ctx.ellipse(272, 154, 36, 24, 0.25, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    // Horned helm
    ctx.fillStyle = '#241e1c'
    ctx.beginPath()
    ctx.moveTo(184, 126)
    ctx.lineTo(188, 66)
    ctx.lineTo(232, 66)
    ctx.lineTo(236, 126)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Horns
    ctx.strokeStyle = '#8f776a'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.moveTo(188, 76)
    ctx.quadraticCurveTo(156, 48, 164, 26)
    ctx.moveTo(232, 76)
    ctx.quadraticCurveTo(264, 48, 256, 26)
    ctx.stroke()

    // Ember visor slit
    ctx.fillStyle = '#e06b48'
    ctx.fillRect(194, 92, 32, 4)

    // Halberd shaft & blade
    ctx.strokeStyle = '#63534b'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(318, 395)
    ctx.lineTo(318, 42)
    ctx.stroke()
    ctx.fillStyle = '#8c837d'
    ctx.beginPath()
    ctx.moveTo(318, 52)
    ctx.lineTo(356, 76)
    ctx.lineTo(318, 118)
    ctx.closePath()
    ctx.fill()
  }

  ctx.restore()
}
