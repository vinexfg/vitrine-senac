import { startParticleIntro } from './login-particles.js'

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

    stopParticles = startParticleIntro(canvas, 'NexusCore', () => finish(true))
    if (stopParticles) {
        intro.classList.add('intro-animated')
        timer = setTimeout(() => finish(true), 4100)
    } else {
        timer = setTimeout(() => finish(false), 650)
    }
}


async function showSuccess() {
    input.blur()
    const reducedMotion = prefersReducedMotion()

    if (!reducedMotion) {
        form.dataset.state = 'playing'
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
const replay = document.querySelector('.login-replay')
replay.hidden = false
replay.addEventListener('click', () => {
    replay.hidden = true
    showIntro()
}, { once: true })
input.focus({ preventScroll: true })
