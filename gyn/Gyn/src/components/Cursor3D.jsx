import { useEffect, useRef, useState } from 'react'

export default function Cursor3D() {
  const dotRef = useRef(null)
  const ringRef = useRef(null)
  const cubeWrapRef = useRef(null)
  const cubeRef = useRef(null)
  const labelRef = useRef(null)
  const [hover, setHover] = useState({ active: false, label: '' })
  const hoverRef = useRef(hover)
  hoverRef.current = hover

  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // keep the cursor but skip the spinning animation
    }

    document.body.classList.add('cursor-active')
    const target = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
    const ring = { x: target.x, y: target.y }
    const cube = { x: target.x, y: target.y }
    const dot = { x: target.x, y: target.y }
    let rotY = 0
    let rotX = 0
    let frame = 0
    let alive = true
    let visible = false
    let down = false

    const onMove = (e) => {
      target.x = e.clientX
      target.y = e.clientY
      if (!visible) {
        visible = true
        if (dotRef.current) dotRef.current.style.opacity = '1'
        if (ringRef.current) ringRef.current.style.opacity = '1'
        if (cubeWrapRef.current) cubeWrapRef.current.style.opacity = '1'
      }
      const el = e.target instanceof Element ? e.target.closest('a, button, [role="button"], input, textarea, select, .tilt, [data-cursor]') : null
      const label = el?.getAttribute('data-cursor-label') || ''
      const isField = el?.tagName === 'INPUT' || el?.tagName === 'TEXTAREA' || el?.tagName === 'SELECT'
      setHover((prev) => {
        const nextActive = Boolean(el) && !isField
        if (prev.active === nextActive && prev.label === label) return prev
        return { active: nextActive, label }
      })
    }

    const onLeave = () => {
      visible = false
      if (dotRef.current) dotRef.current.style.opacity = '0'
      if (ringRef.current) ringRef.current.style.opacity = '0'
      if (cubeWrapRef.current) cubeWrapRef.current.style.opacity = '0'
      if (labelRef.current) labelRef.current.classList.remove('show')
    }

    const onDown = () => {
      down = true
      ringRef.current?.classList.add('is-down')
    }
    const onUp = () => {
      down = false
      ringRef.current?.classList.remove('is-down')
    }

    const tick = () => {
      if (!alive) return
      dot.x += (target.x - dot.x) * 0.65
      dot.y += (target.y - dot.y) * 0.65
      ring.x += (target.x - ring.x) * 0.16
      ring.y += (target.y - ring.y) * 0.16
      cube.x += (target.x - cube.x) * 0.11
      cube.y += (target.y - cube.y) * 0.11

      const vx = target.x - ring.x
      const vy = target.y - ring.y
      rotY += 0.38 + vx * 0.05
      rotX += vy * 0.035
      rotX = Math.max(-42, Math.min(42, rotX * 0.96))

      if (dotRef.current) dotRef.current.style.transform = `translate3d(${dot.x}px, ${dot.y}px, 0)`
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ring.x}px, ${ring.y}px, 0)`
        ringRef.current.classList.toggle('is-hover', hoverRef.current.active)
      }
      if (cubeWrapRef.current) cubeWrapRef.current.style.transform = `translate3d(${cube.x}px, ${cube.y}px, 0)`
      if (cubeRef.current) {
        cubeRef.current.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg) scale(${hoverRef.current.active ? 1.35 : 1})`
        cubeRef.current.style.opacity = down ? '0.55' : '1'
      }
      if (labelRef.current) {
        labelRef.current.style.transform = `translate3d(${ring.x + 20}px, ${ring.y + 18}px, 0)`
        labelRef.current.textContent = hoverRef.current.label || 'OPEN'
        labelRef.current.classList.toggle('show', hoverRef.current.active && Boolean(hoverRef.current.label))
      }
      frame = requestAnimationFrame(tick)
    }

    window.addEventListener('mousemove', onMove, { passive: true })
    document.addEventListener('mouseleave', onLeave)
    window.addEventListener('mousedown', onDown)
    window.addEventListener('mouseup', onUp)
    frame = requestAnimationFrame(tick)

    return () => {
      alive = false
      cancelAnimationFrame(frame)
      window.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseleave', onLeave)
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('mouseup', onUp)
      document.body.classList.remove('cursor-active')
    }
  }, [])

  return (
    <div className="cursor-layer" aria-hidden="true">
      <div className="cursor-ring" ref={ringRef} style={{ opacity: 0 }} />
      <div className="cursor-cube-wrap" ref={cubeWrapRef} style={{ opacity: 0 }}>
        <div className="cursor-cube" ref={cubeRef}>
          <span />
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
      </div>
      <div className="cursor-dot" ref={dotRef} style={{ opacity: 0 }} />
      <div className="cursor-label" ref={labelRef} />
    </div>
  )
}
