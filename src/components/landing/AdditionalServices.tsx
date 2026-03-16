import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Pill, FileText, Globe, Search, ArrowRight, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.1, duration: 0.4 } }),
};

export function PharmacySection() {
  return (
    <section className="bg-card border-y border-border">
      <div className="container py-20">
        <div className="grid md:grid-cols-2 gap-12 items-center max-w-5xl mx-auto">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={0}>
            <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center mb-5">
              <Pill className="h-6 w-6 text-primary" />
            </div>
            <h2 className="text-3xl font-bold text-foreground">Connected Pharmacy Services</h2>
            <p className="mt-4 text-muted-foreground leading-relaxed">
              Seamlessly coordinate medication transfers during discharge. DischargeLink connects directly with local pharmacies to ensure patients arrive at their Adult Family Home with prescriptions filled and medication schedules in place.
            </p>
            <ul className="mt-6 space-y-3">
              {[
                "Auto-send prescription lists to the patient's preferred pharmacy",
                "Real-time refill status & medication-ready alerts",
                "Pharmacy delivery coordination with receiving AFH",
                "Medication reconciliation reports for care continuity",
              ].map((item, i) => (
                <motion.li key={i} className="flex items-start gap-2 text-sm text-muted-foreground" initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={i + 1}>
                  <span className="h-5 w-5 rounded-full bg-success/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="h-2 w-2 rounded-full bg-success" />
                  </span>
                  {item}
                </motion.li>
              ))}
            </ul>
          </motion.div>
          <motion.div
            className="rounded-2xl border border-border bg-background p-8 shadow-sm"
            initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={2}
          >
            <div className="space-y-4">
              <div className="flex items-center gap-3 rounded-lg bg-muted p-4">
                <Pill className="h-5 w-5 text-primary" />
                <div>
                  <div className="text-sm font-medium text-foreground">CVS Pharmacy — Bellevue</div>
                  <div className="text-xs text-muted-foreground">3 prescriptions ready for pickup</div>
                </div>
                <span className="ml-auto text-xs font-semibold text-success bg-success/10 px-2 py-1 rounded-full">Ready</span>
              </div>
              <div className="flex items-center gap-3 rounded-lg bg-muted p-4">
                <Pill className="h-5 w-5 text-primary" />
                <div>
                  <div className="text-sm font-medium text-foreground">Walgreens — Redmond</div>
                  <div className="text-xs text-muted-foreground">1 prescription processing</div>
                </div>
                <span className="ml-auto text-xs font-semibold text-orange-600 bg-orange-100/50 px-2 py-1 rounded-full">Processing</span>
              </div>
              <div className="flex items-center gap-3 rounded-lg bg-muted p-4">
                <Pill className="h-5 w-5 text-primary" />
                <div>
                  <div className="text-sm font-medium text-foreground">Rite Aid — Kirkland</div>
                  <div className="text-xs text-muted-foreground">Delivery scheduled for 2:00 PM</div>
                </div>
                <span className="ml-auto text-xs font-semibold text-primary bg-primary/10 px-2 py-1 rounded-full">Delivering</span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

export function AVSSection() {
  return (
    <section className="container py-20">
      <div className="grid md:grid-cols-2 gap-12 items-center max-w-5xl mx-auto">
        <motion.div
          className="order-2 md:order-1 rounded-2xl border border-border bg-card p-8 shadow-sm"
          initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={0}
        >
          <div className="flex items-center gap-2 mb-4">
            <FileText className="h-5 w-5 text-primary" />
            <span className="text-sm font-semibold text-foreground">After Visit Summary (AVS)</span>
          </div>
          <div className="space-y-3 text-sm">
            <div className="rounded-lg bg-muted p-3">
              <div className="font-medium text-foreground mb-1">Patient: John D.</div>
              <div className="text-xs text-muted-foreground">Discharge Date: March 15, 2026</div>
            </div>
            <div className="rounded-lg bg-muted p-3">
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Diagnoses</div>
              <div className="text-foreground">CHF Stage II, Type 2 Diabetes</div>
            </div>
            <div className="rounded-lg bg-muted p-3">
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Medications</div>
              <div className="text-foreground">Lisinopril 10mg, Metformin 500mg, Furosemide 40mg</div>
            </div>
            <div className="rounded-lg bg-muted p-3">
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Follow-up</div>
              <div className="text-foreground">Cardiology in 7 days, PCP in 14 days</div>
            </div>
          </div>
        </motion.div>
        <motion.div className="order-1 md:order-2" initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={1}>
          <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center mb-5">
            <FileText className="h-6 w-6 text-primary" />
          </div>
          <h2 className="text-3xl font-bold text-foreground">Digital AVS & Discharge Forms</h2>
          <p className="mt-4 text-muted-foreground leading-relaxed">
            Generate and share After Visit Summaries digitally. No more lost paperwork—discharge instructions, medication lists, and follow-up appointments are automatically sent to the receiving AFH.
          </p>
          <ul className="mt-6 space-y-3">
            {[
              "Auto-generate AVS from hospital EHR data",
              "Secure digital sharing with receiving AFH",
              "Medication lists, diagnoses & care instructions",
              "Follow-up appointment scheduling included",
            ].map((item, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                <span className="h-5 w-5 rounded-full bg-success/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="h-2 w-2 rounded-full bg-success" />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </motion.div>
      </div>
    </section>
  );
}

export function StateWebsiteSection() {
  return (
    <section className="bg-card border-y border-border">
      <div className="container py-20">
        <div className="text-center max-w-3xl mx-auto">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={0}>
            <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center mb-5 mx-auto">
              <Globe className="h-6 w-6 text-primary" />
            </div>
            <h2 className="text-3xl font-bold text-foreground">Integrated with State Resources</h2>
            <p className="mt-4 text-muted-foreground leading-relaxed max-w-2xl mx-auto">
              DischargeLink pulls licensing and inspection data directly from your state's public AFH registry. Verify compliance, view inspection history, and access state resources—all without leaving the platform.
            </p>
          </motion.div>
        </div>
        <div className="grid md:grid-cols-3 gap-6 max-w-4xl mx-auto mt-12">
          {[
            {
              title: "License Verification",
              desc: "Real-time license status synced from state databases. Expired or revoked licenses are flagged automatically.",
              link: "WA DSHS",
            },
            {
              title: "Inspection Reports",
              desc: "Access the latest state inspection results for any AFH directly from search results. No separate lookup needed.",
              link: "Inspection Database",
            },
            {
              title: "Complaint History",
              desc: "View filed complaints and resolutions from public state records to make fully informed placement decisions.",
              link: "Public Records",
            },
          ].map((item, i) => (
            <motion.div
              key={item.title}
              className="rounded-xl border border-border bg-background p-6"
              initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={i}
            >
              <h3 className="font-semibold text-foreground mb-2">{item.title}</h3>
              <p className="text-sm text-muted-foreground mb-4">{item.desc}</p>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                <ExternalLink className="h-3 w-3" /> Synced from {item.link}
              </span>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function PatientSearchSection() {
  return (
    <section className="container py-20">
      <div className="text-center max-w-3xl mx-auto">
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={0}>
          <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center mb-5 mx-auto">
            <Search className="h-6 w-6 text-primary" />
          </div>
          <h2 className="text-3xl font-bold text-foreground">Patients & Families Can Search Too</h2>
          <p className="mt-4 text-muted-foreground leading-relaxed max-w-2xl mx-auto">
            Empower patients and their families to explore verified Adult Family Homes on their own. Browse photos, read descriptions, compare services, and find the perfect fit—free and open to everyone.
          </p>
        </motion.div>
        <motion.div
          className="mt-10 rounded-2xl border border-border bg-card p-8 shadow-sm max-w-2xl mx-auto"
          initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={1}
        >
          <div className="flex items-center gap-3 rounded-lg bg-muted p-3 mb-4">
            <Search className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Search by city, zip code, or services needed…</span>
          </div>
          <div className="grid grid-cols-3 gap-3 mb-6">
            {["Memory Care", "Wheelchair Accessible", "Private Room"].map((tag) => (
              <span key={tag} className="rounded-full bg-primary/10 text-primary text-xs font-medium px-3 py-1.5 text-center">
                {tag}
              </span>
            ))}
          </div>
          <Link to="/search">
            <Button className="gap-2 w-full">
              Search Adult Family Homes <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </motion.div>
        <motion.p
          className="mt-6 text-sm text-muted-foreground"
          initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={2}
        >
          No account required. Free for patients and families.
        </motion.p>
      </div>
    </section>
  );
}
