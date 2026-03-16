import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Shield, Clock, Search, Bed, ArrowRight, CheckCircle2, Building2, Home, Star, Users, Pill, ChevronDown } from "lucide-react";
import { PharmacySection, AVSSection, StateWebsiteSection, PatientSearchSection } from "@/components/landing/AdditionalServices";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const stats = [
  { value: "500+", label: "Verified AFHs" },
  { value: "48hr", label: "Avg. Placement Time" },
  { value: "92%", label: "Match Accuracy" },
  { value: "2,400+", label: "Patients Placed" },
];

const features = [
  { icon: Search, title: "Smart Search", desc: "Filter by services, distance, beds, and patient needs in seconds." },
  { icon: Bed, title: "Live Bed Availability", desc: "Real-time bed status updated by AFH owners throughout the day." },
  { icon: Shield, title: "Verified Homes", desc: "Every home is license-verified with background checks and inspections." },
  { icon: Clock, title: "1-Click Referrals", desc: "Send referrals and auto-schedule tours with a single click." },
];

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.1, duration: 0.4 } }),
};

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <nav className="border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
              <Home className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="text-lg font-bold text-foreground">DischargeLink</span>
          </div>
          <div className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">Features</a>
            <a href="#how" className="hover:text-foreground transition-colors">How It Works</a>
            <a href="#pricing" className="hover:text-foreground transition-colors">Pricing</a>
          </div>
          <div className="flex items-center gap-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5">
                  Sign Up <ChevronDown className="h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <Link to="/signup?type=hospital">
                  <DropdownMenuItem className="gap-2 cursor-pointer">
                    <Building2 className="h-4 w-4" /> I'm a Hospital
                  </DropdownMenuItem>
                </Link>
                <Link to="/signup?type=afh">
                  <DropdownMenuItem className="gap-2 cursor-pointer">
                    <Home className="h-4 w-4" /> I'm an AFH Owner
                  </DropdownMenuItem>
                </Link>
                <Link to="/signup?type=patient">
                  <DropdownMenuItem className="gap-2 cursor-pointer">
                    <Search className="h-4 w-4" /> I'm a Patient
                  </DropdownMenuItem>
                </Link>
                <Link to="/signup?type=pharmacy">
                  <DropdownMenuItem className="gap-2 cursor-pointer">
                    <Pill className="h-4 w-4" /> I'm a Pharmacy
                  </DropdownMenuItem>
                </Link>
              </DropdownMenuContent>
            </DropdownMenu>
            <Link to="/login">
              <Button variant="ghost" size="sm">Log In</Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="container py-20 md:py-32">
        <div className="max-w-3xl mx-auto text-center">
          <motion.div initial="hidden" animate="visible" variants={fadeUp} custom={0}>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 text-xs font-semibold text-success mb-6">
              <CheckCircle2 className="h-3.5 w-3.5" /> 500+ Verified Homes Available Now
            </span>
          </motion.div>
          <motion.h1
            className="text-4xl md:text-6xl font-extrabold tracking-tight text-foreground leading-tight"
            initial="hidden" animate="visible" variants={fadeUp} custom={1}
          >
            End Discharge Delays.{" "}
            <span className="text-gradient">Find the Right Home</span>{" "}
            in Minutes.
          </motion.h1>
          <motion.p
            className="mt-6 text-lg text-muted-foreground max-w-2xl mx-auto"
            initial="hidden" animate="visible" variants={fadeUp} custom={2}
          >
            DischargeLink connects hospital discharge planners with verified Adult Family Homes—matching patient needs to available beds with AI-powered precision.
          </motion.p>
          <motion.div
            className="mt-10"
            initial="hidden" animate="visible" variants={fadeUp} custom={3}
          >
            {/* CTA removed for cleaner design */}
          </motion.div>
        </div>
      </section>

      {/* Stats */}
      <section className="border-y border-border bg-card">
        <div className="container py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map((s, i) => (
              <motion.div key={s.label} className="text-center" initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={i}>
                <div className="text-3xl md:text-4xl font-extrabold text-primary">{s.value}</div>
                <div className="mt-1 text-sm text-muted-foreground">{s.label}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="container py-20">
        <div className="text-center mb-14">
          <h2 className="text-3xl font-bold text-foreground">Built for Hospital Workflows</h2>
          <p className="mt-3 text-muted-foreground max-w-xl mx-auto">Every feature designed to reduce discharge delays and improve patient outcomes.</p>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              className="rounded-xl border border-border bg-card p-6 hover:shadow-md transition-shadow"
              initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={i}
            >
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                <f.icon className="h-5 w-5 text-primary" />
              </div>
              <h3 className="font-semibold text-foreground mb-2">{f.title}</h3>
              <p className="text-sm text-muted-foreground">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section id="how" className="bg-card border-y border-border">
        <div className="container py-20">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-bold text-foreground">How It Works</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            {[
              { step: "1", title: "Enter Patient Needs", desc: "Input diagnosis, required services, and location preferences.", icon: Users },
              { step: "2", title: "Get AI-Matched Homes", desc: "Our algorithm scores and ranks homes by fit, availability, and proximity.", icon: Search },
              { step: "3", title: "Send Referral & Tour", desc: "One click sends the referral and schedules a tour automatically.", icon: CheckCircle2 },
            ].map((s, i) => (
              <motion.div key={s.step} className="text-center" initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={i}>
                <div className="h-12 w-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-lg font-bold mx-auto mb-4">{s.step}</div>
                <h3 className="font-semibold text-foreground mb-2">{s.title}</h3>
                <p className="text-sm text-muted-foreground">{s.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Pharmacy Connection */}
      <PharmacySection />

      {/* AVS / Discharge Forms */}
      <AVSSection />

      {/* State Website Integration */}
      <StateWebsiteSection />

      {/* Patient Search */}
      <PatientSearchSection />

      {/* Pricing */}
      <section id="pricing" className="container py-20">
        <div className="text-center mb-14">
          <h2 className="text-3xl font-bold text-foreground">Simple, Transparent Pricing</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-6 max-w-4xl mx-auto">
          {[
            { title: "Hospitals", price: "$7", unit: "per successful referral", features: ["Unlimited searches", "AI match scoring", "Referral tracking dashboard", "Tour scheduling"], cta: "Start Free Trial", primary: false },
            { title: "AFH Standard", price: "$149", unit: "/month", features: ["Full profile listing", "Lead inbox", "Bed status management", "Tour calendar", "Verified badge"], cta: "Get Listed", primary: true },
            { title: "AFH Premium", price: "$299", unit: "/month", features: ["Everything in Standard", "Priority search placement", "Featured listing badge", "Analytics dashboard", "Dedicated support"], cta: "Go Premium", primary: false },
          ].map((p, i) => (
            <motion.div
              key={p.title}
              className={`rounded-xl border p-8 ${p.primary ? "border-primary bg-primary/5 shadow-lg relative" : "border-border bg-card"}`}
              initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={i}
            >
              {p.primary && <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary text-primary-foreground text-xs font-semibold px-3 py-1">Most Popular</span>}
              <h3 className="font-semibold text-foreground text-lg">{p.title}</h3>
              <div className="mt-4">
                <span className="text-4xl font-extrabold text-foreground">{p.price}</span>
                <span className="text-muted-foreground text-sm ml-1">{p.unit}</span>
              </div>
              <ul className="mt-6 space-y-3">
                {p.features.map(f => (
                  <li key={f} className="flex items-center gap-2 text-sm text-muted-foreground">
                    <CheckCircle2 className="h-4 w-4 text-success flex-shrink-0" /> {f}
                  </li>
                ))}
              </ul>
              <Link to="/signup">
                <Button className="w-full mt-8" variant={p.primary ? "default" : "outline"}>{p.cta}</Button>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="bg-navy">
        <div className="container py-20 text-center">
          <h2 className="text-3xl font-bold text-navy-foreground">Ready to streamline discharges?</h2>
          <p className="mt-3 text-navy-foreground/70 max-w-lg mx-auto">Join hundreds of hospitals and AFHs already using DischargeLink.</p>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-card">
        <div className="container py-8 flex flex-col md:flex-row justify-between items-center gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded bg-primary flex items-center justify-center">
              <Home className="h-3 w-3 text-primary-foreground" />
            </div>
            <span className="font-semibold text-foreground">DischargeLink</span>
          </div>
          <div className="flex gap-6">
            <a href="#" className="hover:text-foreground transition-colors">Privacy</a>
            <a href="#" className="hover:text-foreground transition-colors">Terms</a>
            <a href="#" className="hover:text-foreground transition-colors">HIPAA</a>
            <a href="#" className="hover:text-foreground transition-colors">Contact</a>
          </div>
          <div>© 2024 DischargeLink. All rights reserved.</div>
        </div>
      </footer>
    </div>
  );
}
