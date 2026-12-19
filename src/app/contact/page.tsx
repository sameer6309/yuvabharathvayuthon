"use client";

import React, { useState } from "react";
import { Mail, MapPin, Phone } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { submitContactRequest } from "@/lib/api-client";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [organisation, setOrganisation] = useState("");
  const [topic, setTopic] = useState("College Pilot Inquiry");
  const [message, setMessage] = useState("");
  const [statusMsg, setStatusMsg] = useState<{ type: "error" | "success"; text: string } | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    if (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || message.trim().length < 10) {
      setStatusMsg({
        type: "error",
        text: "Please provide your name, a valid email, and a message of at least 10 characters.",
      });
      return;
    }

    setSubmitting(true);
    const res = await submitContactRequest({
      name: name.trim(),
      email: email.trim(),
      organisation: organisation.trim(),
      topic,
      message: message.trim(),
    });
    setSubmitting(false);

    if (!res.ok) {
      setStatusMsg({
        type: "error",
        text: res.error || "Unable to send inquiry right now.",
      });
      return;
    }

    setStatusMsg({
      type: "success",
      text: res.data?.message || "Inquiry submitted.",
    });
    setName("");
    setEmail("");
    setOrganisation("");
    setMessage("");
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F8FC]">
      <Navbar />
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-4">
            <h1 className="text-3xl font-bold text-[#10283F]">Contact Yuva Bharath</h1>
            <p className="text-sm leading-relaxed text-slate-600">
              Reach out regarding campus pilot deployments, employer verification standards, or
              platform privacy governance.
            </p>
            <div className="enterprise-card p-5 space-y-3 text-sm text-slate-700">
              <div className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-[#215ABD]" />
                <span>pilot-desk@yuvabharath.example</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-[#00796B]" />
                <span>Pilot Support Hours: Mon–Fri, 10:00–17:30 IST</span>
              </div>
              <div className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 text-[#10283F]" />
                <span>Digital Education & Skill Innovation Workspace, India</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="enterprise-card p-6 sm:p-8">
              <h2 className="text-lg font-semibold text-[#10283F]">Send an Inquiry</h2>
              {statusMsg && (
                <div
                  role="alert"
                  className={`mt-4 rounded-lg border p-3 text-xs font-medium ${
                    statusMsg.type === "success"
                      ? "border-[#00796B]/30 bg-[#00796B]/10 text-[#00796B]"
                      : "border-amber-300 bg-amber-50 text-amber-900"
                  }`}
                >
                  {statusMsg.text}
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="c-name" className="block text-sm font-medium text-[#10283F]">
                      Your Name
                    </label>
                    <input
                      id="c-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="c-email" className="block text-sm font-medium text-[#10283F]">
                      Email Address
                    </label>
                    <input
                      id="c-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="c-org" className="block text-sm font-medium text-[#10283F]">
                      Institution / Organisation
                    </label>
                    <input
                      id="c-org"
                      type="text"
                      value={organisation}
                      onChange={(e) => setOrganisation(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="c-topic" className="block text-sm font-medium text-[#10283F]">
                      Topic
                    </label>
                    <select
                      id="c-topic"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option>College Pilot Inquiry</option>
                      <option>Employer / Recruiter Onboarding</option>
                      <option>Hackathon / Competition Hosting</option>
                      <option>Privacy & Data Governance</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="c-msg" className="block text-sm font-medium text-[#10283F]">
                    Message
                  </label>
                  <textarea
                    id="c-msg"
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#215ABD] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1a499b] disabled:opacity-50"
                >
                  {submitting ? "Sending..." : "Submit Inquiry"}
                </button>
              </form>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
