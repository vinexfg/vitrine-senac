(() => {
'use strict'

const sphereDuration = 560
const scatterDuration = 540
const formDuration = 1050
const maxStagger = 240
const introDuration = 3450

const easeOut = (t) => 1 - (1 - t) ** 3
const easeInOut = (t) => t * t * (3 - 2 * t)
const clamp = (n) => Math.min(1, Math.max(0, n))

function sphereShape(count) {
    const points = new Float32Array(count * 3)
    for (let i = 0; i < points.length; i += 3) {
        const y = Math.random() < .28
            ? (Math.random() < .5 ? -1 : 1) * (1 - Math.random() ** 2.2 * .35)
            : Math.random() * 2 - 1
        const heading = Math.random() * 2 * Math.PI
        const ring = Math.sqrt(1 - y * y)
        points[i] = Math.cos(heading) * ring
        points[i + 1] = y
        points[i + 2] = Math.sin(heading) * ring
    }
    return points
}

function textShape(text, count) {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return null

    const font = '900 128px system-ui, sans-serif'
    ctx.font = font
    canvas.width = Math.ceil(ctx.measureText(text).width) + 32
    canvas.height = 176
    ctx.font = font
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, canvas.width / 2, canvas.height / 2)

    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const filled = []
    let minX = Infinity
    let maxX = 0
    let minY = Infinity
    let maxY = 0
    for (let y = 0; y < canvas.height; y++) {
        for (let x = 0; x < canvas.width; x++) {
            if (data[(y * canvas.width + x) * 4 + 3] < 128) continue
            filled.push(x, y)
            minX = Math.min(minX, x)
            maxX = Math.max(maxX, x)
            minY = Math.min(minY, y)
            maxY = Math.max(maxY, y)
        }
    }
    if (!filled.length) return null

    const centerX = (minX + maxX) / 2
    const centerY = (minY + maxY) / 2
    const unit = (maxX - minX) / 3.6
    const points = new Float32Array(count * 3)
    for (let i = 0; i < points.length; i += 3) {
        const sample = Math.floor(Math.random() * (filled.length / 2)) * 2
        points[i] = (filled[sample] + Math.random() - centerX) / unit
        points[i + 1] = (filled[sample + 1] + Math.random() - centerY) / unit
        points[i + 2] = (Math.random() - .5) * .04
    }
    return points
}

function startParticleIntro(canvas, name, onEnd) {
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return null

    const compact = canvas.clientWidth < 600
    const count = compact ? 2400 : 5200
    const minimumFrameMs = compact ? 31 : 15
    const source = sphereShape(count)
    const target = textShape(name, count)
    if (!target) return null

    const burst = new Float32Array(source.length)
    const brightness = new Float32Array(count)
    const stagger = new Float32Array(count)
    const rotation = sphereDuration / 1000 * .62
    for (let particle = 0; particle < count; particle++) {
        const i = particle * 3
        const x = source[i]
        const z = source[i + 2]
        source[i] = x * Math.cos(rotation) + z * Math.sin(rotation)
        source[i + 2] = z * Math.cos(rotation) - x * Math.sin(rotation)
        const push = 1.4 + Math.random() * .8
        for (let axis = 0; axis < 3; axis++) {
            burst[i + axis] = source[i + axis] * push + (Math.random() - .5) * .7
        }
        brightness[particle] = .35 + Math.random() * .65
        stagger[particle] = Math.random() * maxStagger
    }

    let width
    let height
    let pixelRatio
    const resize = () => {
        pixelRatio = Math.min(window.devicePixelRatio || 1, compact ? 1 : 1.5)
        width = canvas.clientWidth
        height = canvas.clientHeight
        canvas.width = Math.round(width * pixelRatio)
        canvas.height = Math.round(height * pixelRatio)
        ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)

    let frame = 0
    let start
    let lastDraw = -Infinity
    function draw(now) {
        if (now - lastDraw < minimumFrameMs) {
            frame = requestAnimationFrame(draw)
            return
        }
        lastDraw = now
        start ??= now
        const elapsed = now - start
        const scatter = easeOut(clamp((elapsed - sphereDuration) / scatterDuration))
        const morphStart = elapsed - sphereDuration - scatterDuration
        const tilt = .17 * (1 - easeOut(clamp(morphStart / formDuration)))
        const cosTilt = Math.cos(tilt)
        const sinTilt = Math.sin(tilt)
        const yaw = Math.min(0, (elapsed - sphereDuration) / 1000 * .62)
        const cosYaw = Math.cos(yaw)
        const sinYaw = Math.sin(yaw)
        const radius = Math.min(width * .23, height * .27, 245)
        const entrance = easeOut(clamp(elapsed / 300))
        const forming = morphStart > 0
        const from = forming ? burst : source
        const to = forming ? target : burst
        ctx.globalAlpha = 1
        ctx.globalCompositeOperation = 'source-over'
        ctx.fillStyle = '#000'
        ctx.fillRect(0, 0, width, height)
        ctx.globalCompositeOperation = 'lighter'
        ctx.fillStyle = '#fff'

        for (let particle = 0; particle < count; particle++) {
            const i = particle * 3
            const progress = forming
                ? easeInOut(clamp((morphStart - stagger[particle]) / formDuration))
                : scatter
            const px = from[i] + (to[i] - from[i]) * progress
            const py = from[i + 1] + (to[i + 1] - from[i + 1]) * progress
            const pz = from[i + 2] + (to[i + 2] - from[i + 2]) * progress
            const x = cosYaw * px + sinYaw * pz
            const z = cosYaw * pz - sinYaw * px
            const y = cosTilt * py - sinTilt * z
            const depth = sinTilt * py + cosTilt * z
            const perspective = 3.8 / Math.max(1, 3.8 - depth)
            const light = clamp((1 + depth) / 2)
            const size = 1 + light * .7
            ctx.globalAlpha = brightness[particle] * entrance * (.34 + .66 * light)
            ctx.fillRect(width / 2 + x * radius * perspective, height / 2 + y * radius * perspective, size, size)
        }

        if (elapsed < introDuration) frame = requestAnimationFrame(draw)
        else onEnd()
    }
    frame = requestAnimationFrame(draw)
    return () => {
        cancelAnimationFrame(frame)
        observer.disconnect()
    }
}



const form = document.querySelector('.login-form')
const input = form.elements.pin
const slots = [...form.querySelectorAll('.pin-slot')]
const button = form.querySelector('button')
const runner = form.querySelector('.pin-runner')
const feedback = document.querySelector('.login-feedback')
const initialFeedback = feedback.textContent
let submitting = false

function paintSlots() {
    const current = Math.min(input.selectionStart ?? input.value.length, slots.length - 1)
    slots.forEach((slot, index) => {
        slot.textContent = input.value[index] ? '•' : ''
        slot.toggleAttribute('data-current', index === current)
    })
}

function prefersReducedMotion() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return true
    try {
        return localStorage.getItem('nexus-motion') === 'reduced'
    } catch {
        return false
    }
}

function showIntro() {
    const intro = document.querySelector('.login-intro')
    if (!intro) {
        input.focus({ preventScroll: true })
        return
    }

    const card = form.closest('main')
    const skip = intro.querySelector('button')
    const canvas = intro.querySelector('canvas')
    let stopParticles
    let timer
    let closing = false

    function revealLogin() {
        stopParticles?.()
        intro.remove()
        card.hidden = false
        card.inert = false
        input.focus({ preventScroll: true })
    }

    function finish(transition) {
        if (closing) return
        closing = true
        clearTimeout(timer)

        if (transition) {
            card.hidden = false
            intro.classList.add('intro-leaving')
            setTimeout(revealLogin, 240)
        } else {
            revealLogin()
        }
    }

    card.hidden = true
    card.inert = true
    intro.hidden = false
    skip.addEventListener('click', () => finish(false))
    intro.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') finish(false)
    })
    skip.focus({ preventScroll: true })

    if (prefersReducedMotion()) {
        timer = setTimeout(() => finish(false), 650)
        return
    }

    try {
        stopParticles = startParticleIntro(canvas, 'NexusCore', () => finish(true))
    } catch {
        timer = setTimeout(() => finish(false), 650)
        return
    }
    if (stopParticles) {
        intro.classList.add('intro-animated')
        timer = setTimeout(() => finish(true), 4100)
    } else {
        timer = setTimeout(() => finish(false), 650)
    }
}


function iniciarAudio() {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) return null

    try {
        const audio = new Audio()
        if (audio.state === 'suspended') void audio.resume().catch(() => {})
        return audio
    } catch {
        return null
    }
}

function tocarTom(audio, inicio, frequencia, destino, duracao) {
    const oscilador = audio.createOscillator()
    const volume = audio.createGain()
    oscilador.type = 'triangle'
    oscilador.frequency.setValueAtTime(frequencia, inicio)
    oscilador.frequency.exponentialRampToValueAtTime(destino, inicio + duracao)
    volume.gain.setValueAtTime(0.0001, inicio)
    volume.gain.linearRampToValueAtTime(0.055, inicio + 0.014)
    volume.gain.exponentialRampToValueAtTime(0.0001, inicio + duracao)
    oscilador.connect(volume)
    volume.connect(audio.destination)
    oscilador.start(inicio)
    oscilador.stop(inicio + duracao)
}

async function showSuccess() {
    input.blur()
    const reducedMotion = prefersReducedMotion()
    const audio = iniciarAudio()

    if (!reducedMotion) {
        form.dataset.state = 'playing'
        if (audio) {
            try {
                const inicio = audio.currentTime
                slots.forEach((slot, indice) => {
                    const tempo = getComputedStyle(slot).getPropertyValue('--clear-delay').trim()
                    const atraso = (parseFloat(tempo) || 0) / (tempo.endsWith('ms') ? 1000 : 1)
                    const frequencia = 330 + indice * 31
                    tocarTom(audio, inicio + atraso, frequencia, frequencia * 1.36, 0.09)
                })
            } catch { /* O efeito visual continua quando o áudio está indisponível. */ }
        }
        let timer
        const timeout = new Promise((resolve) => { timer = setTimeout(resolve, 1600) })
        const animations = runner.getAnimations?.() ?? []
        await Promise.race([
            animations.length ? Promise.allSettled(animations.map((animation) => animation.finished)) : timeout,
            timeout,
        ])
        clearTimeout(timer)
    }
    form.dataset.state = reducedMotion ? 'success-still' : 'success'
    if (audio) {
        try {
            const inicio = audio.currentTime
            tocarTom(audio, inicio, 528, 580, 0.12)
            tocarTom(audio, inicio + 0.11, 704, 766, 0.18)
        } catch { /* A confirmação e a entrada permanecem disponíveis. */ }
    }
    feedback.textContent = 'Acesso liberado'
    setTimeout(() => location.replace('./painel.html'), reducedMotion ? 650 : 900)
}

async function submitPin(event) {
    event.preventDefault()
    if (submitting || !input.validity.valid) return

    submitting = true
    input.readOnly = true
    button.disabled = true
    form.dataset.state = 'pending'
    feedback.textContent = 'Verificando…'

    if (input.value === '1010') {
        void showSuccess()
        return
    }
    feedback.textContent = 'Código incorreto. Tente de novo.'
    form.dataset.state = 'error'
    submitting = false
    input.readOnly = false
    button.disabled = false
    input.value = ''
    paintSlots()
    input.focus({ preventScroll: true })
}

form.dataset.enhanced = ''
form.addEventListener('submit', submitPin)
input.addEventListener('input', () => {
    input.value = input.value.replace(/\D/g, '').slice(0, slots.length)
    if (!submitting && form.dataset.state === 'error') {
        delete form.dataset.state
        feedback.textContent = initialFeedback
    }
    paintSlots()
    if (input.value.length === slots.length && input.validity.valid) form.requestSubmit()
})
input.addEventListener('focus', paintSlots)
input.addEventListener('select', paintSlots)
input.addEventListener('keyup', paintSlots)
paintSlots()
if (new URLSearchParams(location.search).has('retorno')) input.focus({ preventScroll: true })
else showIntro()

})();
