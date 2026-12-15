import { Link } from "react-router-dom";
import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Shield, Scan, Network, Bot, Lock, Eye, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import PageTransition from "@/components/PageTransition";
import { Atmosphere } from "@/components/animations/Atmosphere";
import { Reveal } from "@/components/animations/Reveal";
import "@/styles/animations.css";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  depth: number;
  hue: number;
  alpha: number;
}

interface Pulse {
  a: number;
  b: number;
  progress: number;
  speed: number;
}

/* Animated dependency network node */
const NetworkNode = ({ x, y, size, delay, color }: { x: string; y: string; size: number; delay: number; color: string }) => (
  <motion.div
    className="absolute rounded-full border"
    style={{ left: x, top: y, width: size, height: size, borderColor: color, background: `${color}15` }}
    animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }}
    transition={{ duration: 3, repeat: Infinity, delay }}
  />
);

const Landing = () => {
  const heroRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const features = [
    { icon: Scan, title: "Deep Dependency Scanning", desc: "Analyze package.json, requirements.txt, and more. Detect vulnerabilities in every layer of your supply chain." },
    { icon: Shield, title: "Security Score (0–100)", desc: "Get a comprehensive security score for your project based on vulnerability severity, dependency health, and risk factors." },
    { icon: Network, title: "Dependency Graph", desc: "Visualize your entire dependency tree with risk-coded nodes. See exactly where vulnerabilities hide." },
    { icon: Bot, title: "AI Security Copilot", desc: "Ask questions about risky packages, get safer alternatives, and understand CVEs in plain English." },
    { icon: Eye, title: "CVE Intelligence", desc: "Real-time vulnerability insights with CVE IDs, severity levels, affected versions, and suggested fixes." },
    { icon: Lock, title: "Supply Chain Protection", desc: "Detect malicious packages, typosquatting, and dependency confusion attacks before they hit production." },
  ];

  useEffect(() => {
    const hero = heroRef.current;
    const canvas = canvasRef.current;
    if (!hero || !canvas) return;

    const context = canvas.getContext("2d");
    if (!context) {
      // Canvas 2D unavailable: reveal the CSS gradient/grid fallback instead.
      hero.querySelector(".os3a-hero__fallback")?.classList.add("is-visible");
      return;
    }

    let frame = 0;
    let running = true;
    let width = 0;
    let height = 0;
    let mobile = false;
    let particles: Particle[] = [];
    let links: Array<[number, number, number]> = [];
    let pulses: Pulse[] = [];
    let lastTime = 0;
    let reducedMotion = false;
    let mediaQuery: MediaQueryList | null = null;

    const rand = (min: number, max: number) => min + Math.random() * (max - min);

    const buildScene = () => {
      mobile = width < 768;
      const density = mobile ? 26 : 70;
      const baseCount = Math.max(18, Math.min(density, Math.round((width * height) / 14000)));
      particles = [];

      for (let i = 0; i < baseCount; i += 1) {
        const depth = Math.random();
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: rand(-0.18, 0.18) * (0.4 + depth),
          vy: rand(-0.14, 0.14) * (0.4 + depth),
          radius: mobile ? 0.7 + depth * 1.1 : 0.9 + depth * 1.9,
          depth,
          hue: depth > 0.72 ? 265 : depth > 0.35 ? 195 : 205,
          alpha: 0.25 + depth * 0.55,
        });
      }

      links = [];
      for (let i = 0; i < particles.length; i += 1) {
        for (let j = i + 1; j < particles.length; j += 1) {
          const a = particles[i];
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 150) links.push([i, j, dist]);
        }
      }

      pulses = [];
      const pulseCount = mobile ? 2 : 4;
      for (let i = 0; i < pulseCount; i += 1) {
        if (links.length === 0) break;
        const link = links[Math.floor(Math.random() * links.length)];
        pulses.push({
          a: link[0],
          b: link[1],
          progress: Math.random(),
          speed: rand(0.05, 0.14),
        });
      }
    };

    const resize = () => {
      const rect = hero.getBoundingClientRect();
      const nextWidth = Math.max(1, Math.round(rect.width));
      const nextHeight = Math.max(1, Math.round(rect.height));
      if (nextWidth === width && nextHeight === height) return;

      width = nextWidth;
      height = nextHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);

      buildScene();
    };

    const drawRing = (cx: number, cy: number, radius: number, alpha: number, lineWidth: number, color: string) => {
      context.beginPath();
      context.arc(cx, cy, radius, 0, Math.PI * 2);
      context.strokeStyle = color;
      context.globalAlpha = alpha;
      context.lineWidth = lineWidth;
      context.stroke();
      context.globalAlpha = 1;
    };

    const draw = (time: number) => {
      if (!running) return;

      const dt = lastTime === 0 ? 0.016 : Math.min((time - lastTime) / 1000, 0.05);
      lastTime = time;
      const seconds = time / 1000;

      context.clearRect(0, 0, width, height);

      // Ambient base wash keeps the hero from pure black while preserving depth.
      const wash = context.createRadialGradient(width * 0.5, height * 0.45, 0, width * 0.5, height * 0.45, Math.max(width, height) * 0.75);
      wash.addColorStop(0, "rgba(8, 16, 30, 0.9)");
      wash.addColorStop(1, "rgba(3, 5, 10, 1)");
      context.fillStyle = wash;
      context.fillRect(0, 0, width, height);

      // Slowly rotating holographic rings (parallax: inner rings move faster).
      const cx = width * 0.5;
      const cy = height * 0.46;
      const orbit = seconds * 0.06;
      const ringCount = mobile ? 3 : 5;
      for (let i = 0; i < ringCount; i += 1) {
        const radius = Math.min(width, height) * (0.18 + i * 0.115) * (1 + Math.sin(seconds * 0.25 + i) * 0.02);
        const tilt = 1 - i * 0.12;
        context.save();
        context.translate(cx, cy);
        context.transform(1, 0, 0.16 * tilt, 1, 0, 0);
        context.rotate(orbit + i * 0.5);
        drawRing(0, 0, radius, 0.10 + i * 0.02, 1, "rgba(96, 200, 255, 0.55)");
        context.restore();
      }

      // Faint radial scan wave expanding from the hero centre.
      const waveRadius = ((seconds * 90) % (Math.max(width, height) * 1.1));
      const waveAlpha = 0.16 * (1 - waveRadius / (Math.max(width, height) * 1.1));
      if (waveAlpha > 0) {
        context.beginPath();
        context.arc(cx, cy, waveRadius, 0, Math.PI * 2);
        context.strokeStyle = `rgba(120, 220, 255, ${waveAlpha})`;
        context.lineWidth = 1.5;
        context.stroke();
      }

      // Very subtle thin grid for holographic depth.
      const grid = 96;
      context.beginPath();
      for (let x = (width * 0.5) % grid; x < width; x += grid) {
        context.moveTo(x, 0);
        context.lineTo(x, height);
      }
      for (let y = (height * 0.46) % grid; y < height; y += grid) {
        context.moveTo(0, y);
        context.lineTo(width, y);
      }
      context.strokeStyle = "rgba(90, 170, 230, 0.045)";
      context.lineWidth = 1;
      context.stroke();

      // Update particles (wrap smoothly, slow drift with depth-based speed).
      for (const p of particles) {
        p.x += p.vx * dt * (1 + p.depth * 1.5);
        p.y += p.vy * dt * (1 + p.depth * 1.5);
        if (p.x < -8) p.x = width + 8;
        else if (p.x > width + 8) p.x = -8;
        if (p.y < -8) p.y = height + 8;
        else if (p.y > height + 8) p.y = -8;
      }

      // Rebuild links (bounded O(n^2) with early distance checks).
      links = [];
      for (let i = 0; i < particles.length; i += 1) {
        for (let j = i + 1; j < particles.length; j += 1) {
          const a = particles[i];
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 150) links.push([i, j, dist]);
        }
      }

      // Connections.
      for (const [i, j, dist] of links) {
        const a = particles[i];
        const b = particles[j];
        const strength = 1 - dist / 150;
        context.beginPath();
        context.moveTo(a.x, a.y);
        context.lineTo(b.x, b.y);
        context.strokeStyle = `rgba(110, 200, 255, ${0.10 + strength * 0.22})`;
        context.lineWidth = 0.7 + strength * 0.7;
        context.stroke();
      }

      // Data pulses travelling along a few links.
      for (const pulse of pulses) {
        const a = particles[pulse.a];
        const b = particles[pulse.b];
        if (!a || !b) continue;
        pulse.progress += pulse.speed * dt * 0.6;
        if (pulse.progress > 1) pulse.progress -= 1;
        const x = a.x + (b.x - a.x) * pulse.progress;
        const y = a.y + (b.y - a.y) * pulse.progress;
        const glow = context.createRadialGradient(x, y, 0, x, y, 9);
        glow.addColorStop(0, "rgba(190, 245, 255, 0.85)");
        glow.addColorStop(1, "rgba(120, 220, 255, 0)");
        context.fillStyle = glow;
        context.beginPath();
        context.arc(x, y, 9, 0, Math.PI * 2);
        context.fill();
      }

      // Particles with subtle glow.
      for (const p of particles) {
        context.beginPath();
        context.arc(p.x, p.y, p.radius * 2.4, 0, Math.PI * 2);
        context.fillStyle = `hsla(${p.hue}, 95%, 70%, ${p.alpha * 0.12})`;
        context.fill();

        context.beginPath();
        context.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        context.fillStyle = `hsla(${p.hue}, 95%, 78%, ${p.alpha})`;
        context.fill();
      }

      // Occasional controlled illumination pulse on a few nodes.
      const pulseIndex = Math.floor((seconds / 6) % particles.length);
      const pulseNode = particles[pulseIndex];
      if (pulseNode) {
        const flare = 0.5 + 0.5 * Math.sin(seconds * 3);
        context.beginPath();
        context.arc(pulseNode.x, pulseNode.y, pulseNode.radius * (4 + flare * 3), 0, Math.PI * 2);
        context.fillStyle = `hsla(190, 100%, 80%, ${0.06 + flare * 0.08})`;
        context.fill();
      }

      frame = requestAnimationFrame(draw);
    };

    reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const onMotionChange = () => {
      reducedMotion = mediaQuery?.matches ?? false;
      if (reducedMotion) {
        cancelAnimationFrame(frame);
        frame = 0;
        draw(0);
      } else if (!frame) {
        lastTime = 0;
        frame = requestAnimationFrame(draw);
      }
    };

    mediaQuery?.addEventListener?.("change", onMotionChange);

    resize();
    if (reducedMotion) {
      draw(0);
    } else {
      frame = requestAnimationFrame(draw);
    }

    const observer = new ResizeObserver(resize);
    observer.observe(hero);

    return () => {
      running = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      mediaQuery?.removeEventListener?.("change", onMotionChange);
    };
  }, []);

  return (
    <PageTransition>
      <div className="min-h-screen">
        {/* Hero */}
        <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
          {/* Procedural holographic cybersecurity network (canvas background) */}
          <div ref={heroRef} className="os3a-hero">
            <canvas ref={canvasRef} className="os3a-hero__canvas" aria-hidden="true" />
            <div className="os3a-hero__fallback" aria-hidden="true" />
          </div>

          {/* Isolated animated atmosphere (grid drift + aurora + constellation) */}
          <div className="absolute inset-0 z-[1] pointer-events-none">
            <Atmosphere nodes={16} />
          </div>

          {/* Ambient glows */}
          <motion.div
            className="absolute top-1/4 left-1/6 w-[500px] h-[500px] rounded-full blur-[120px] z-[1]"
            style={{ background: "radial-gradient(circle, hsl(145 80% 50% / 0.12), transparent)" }}
            animate={{ opacity: [0.3, 0.6, 0.3], scale: [1, 1.15, 1] }}
            transition={{ duration: 5, repeat: Infinity }}
          />
          <motion.div
            className="absolute bottom-1/4 right-1/6 w-[400px] h-[400px] rounded-full blur-[100px] z-[1]"
            style={{ background: "radial-gradient(circle, hsl(57 255 136% / 0.1), transparent)" }}
            animate={{ opacity: [0.4, 0.2, 0.4], scale: [1.1, 1, 1.1] }}
            transition={{ duration: 6, repeat: Infinity, delay: 1 }}
          />

          {/* Floating network nodes */}
          <div className="absolute inset-0 pointer-events-none z-[2]">
            <NetworkNode x="8%" y="18%" size={14} delay={0} color="hsl(57 255 136%)" />
            <NetworkNode x="22%" y="32%" size={9} delay={0.5} color="hsl(145 80% 50%)" />
            <NetworkNode x="6%" y="58%" size={11} delay={1} color="hsl(57 255 136%)" />
            <NetworkNode x="78%" y="22%" size={16} delay={0.3} color="hsl(0 85% 55%)" />
            <NetworkNode x="83%" y="48%" size={9} delay={0.8} color="hsl(0 214 143%)" />
            <NetworkNode x="88%" y="68%" size={11} delay={1.2} color="hsl(145 80% 50%)" />
            <NetworkNode x="72%" y="74%" size={7} delay={0.6} color="hsl(45 100% 55%)" />
            <NetworkNode x="18%" y="72%" size={9} delay={1.5} color="hsl(57 255 136%)" />
            <NetworkNode x="62%" y="12%" size={11} delay={0.9} color="hsl(57 255 136%)" />
            <NetworkNode x="42%" y="84%" size={7} delay={1.8} color="hsl(0 214 143%)" />
            <NetworkNode x="50%" y="8%" size={8} delay={2.1} color="hsl(45 100% 55%)" />
            <NetworkNode x="92%" y="35%" size={6} delay={1.3} color="hsl(57 255 136%)" />
          </div>

          <div className="container relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-4xl mx-auto text-center"
            >
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-primary/30 bg-primary/5 mb-8 os3a-glow-border"
              >
                <div className="w-2 h-2 rounded-full bg-primary animate-pulse-glow" />
                <span className="text-xs font-medium text-primary">AI-Powered Supply Chain Security</span>
              </motion.div>

<motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.25, type: "spring", stiffness: 120, damping: 18 }}
                className="mx-auto mb-8 relative"
              >
                <motion.div
                  animate={undefined}
                  className="w-20 h-20 mx-auto rounded-2xl bg-primary/10 border border-primary/25 flex items-center justify-center glow-green os3a-btn-lift"
                >
                  <Shield className="w-10 h-10 text-primary" />
                </motion.div>
                <motion.div
                  className="absolute inset-0 w-20 h-20 mx-auto rounded-2xl bg-primary/10"
                  animate={undefined}
                />
                <div className="absolute inset-0 w-20 h-20 mx-auto rounded-2xl animate-ping bg-primary/5" />
              </motion.div>

              <h1 className="text-5xl md:text-7xl lg:text-8xl font-black tracking-tight mb-4">
                <span className="text-foreground drop-shadow-[0_0_20px_hsl(145_80%_50%/0.15)]">OS</span>
                <span className="text-primary drop-shadow-[0_0_30px_hsl(145_80%_50%/0.5)]">³</span>
              </h1>
              <p className="text-xl md:text-2xl font-semibold text-foreground/90 mb-2">
                Open Source Security Score
              </p>
              <p className="text-lg md:text-xl text-primary font-medium mb-6 drop-shadow-[0_0_10px_hsl(145_80%_50%/0.3)]">
                AI Copilot for Dependency Security
              </p>
              <p className="text-base text-foreground/60 max-w-2xl mx-auto mb-10 leading-relaxed">
                Scan your open-source dependencies, detect vulnerabilities and malicious packages,
                and get AI-powered recommendations — all in one platform built for DevSecOps teams.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Button asChild size="lg" className="os3a-btn-lift gap-2 glow-green text-base px-8 h-12">
                  <Link to="/scan">
                    <Scan className="w-4 h-4" />
                    Scan Project
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg" className="os3a-btn-lift gap-2 border-accent/40 text-accent hover:bg-accent/10 text-base px-8 h-12">
                  <Link to="/dashboard">
                    Try Demo
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </Button>
              </div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.8 }}
                className="flex items-center justify-center gap-8 mt-16 text-sm"
              >
                {[
                  { val: "50K+", label: "Packages Scanned" },
                  { val: "12K+", label: "CVEs Detected" },
                  { val: "99.2%", label: "Accuracy" },
                ].map((s) => (
                  <div key={s.label} className="flex flex-col items-center gap-1">
                    <span className="font-mono text-2xl font-bold text-primary drop-shadow-[0_0_8px_hsl(57_255_136%/0.4)]">{s.val}</span>
                    <span className="text-foreground/50 text-xs">{s.label}</span>
                  </div>
                ))}
              </motion.div>
            </motion.div>
          </div>
        </section>

        {/* Features */}
        <section className="py-24 border-t border-border/50 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-background via-card/20 to-background" />
          <div className="container relative">
            <div className="text-center mb-16">
              <Reveal>
                <p className="text-xs uppercase tracking-widest text-primary mb-3 font-semibold">Platform Features</p>
                <h2 className="text-3xl md:text-4xl font-bold mb-4 text-foreground">Enterprise-Grade Security <span className="text-primary">Intelligence</span></h2>
                <p className="text-foreground/50 max-w-xl mx-auto">Everything you need to secure your open-source supply chain, from scanning to remediation.</p>
              </Reveal>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
              {features.map((f, i) => (
                <Reveal key={f.title} delay={i * 0.06}>
                  <div className="group h-full p-6 rounded-xl border border-border/50 bg-card/30 backdrop-blur-sm hover:border-primary/40 hover:bg-card/60 transition-all os3a-glow-border">
                    <div className="w-11 h-11 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center mb-4 group-hover:glow-green transition-all group-hover:scale-110">
                      <f.icon className="w-5 h-5 text-primary" />
                    </div>
                    <h3 className="font-semibold mb-2 text-foreground">{f.title}</h3>
                    <p className="text-sm text-foreground/50 leading-relaxed">{f.desc}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="py-24 border-t border-border/50">
          <div className="container">
            <div className="max-w-2xl mx-auto text-center">
              <Zap className="w-10 h-10 text-primary mx-auto mb-6" />
              <h2 className="text-3xl font-bold mb-4 text-foreground">Ready to Secure Your <span className="text-primary">Dependencies</span>?</h2>
              <p className="text-foreground/50 mb-8">Start scanning your project in seconds. No setup required.</p>
              <Button asChild size="lg" className="os3a-btn-lift glow-green px-8 h-12">
                <Link to="/scan">
                  Get Started Free <ArrowRight className="w-4 h-4 ml-2" />
                </Link>
              </Button>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="py-8 border-t border-border/50">
          <div className="container flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-primary" />
              <span className="text-sm text-foreground/50">OS³ — Open Source Security Score</span>
            </div>
            <p className="text-xs text-foreground/40">Securing the open-source supply chain.</p>
          </div>
        </footer>
      </div>
    </PageTransition>
  );
};

export default Landing;
