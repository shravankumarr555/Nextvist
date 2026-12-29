"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Send } from "lucide-react";
import { COMPLIANCE_INFO } from "@/lib/compliance";

export function ContactFormClient() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<{
    name: string;
    email: string;
  } | null>(null);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (!trimmedName || !trimmedEmail || !trimmedMessage) {
      setError("Please fill in your name, email address, and message.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    setError(null);
    setSubmitted({ name: trimmedName, email: trimmedEmail });
    setName("");
    setEmail("");
    setMessage("");
  }

  if (submitted) {
    return (
      <div
        role="status"
        className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-7 shadow-xs sm:p-8"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F0FDFA] text-[#059669]">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h2 className="mt-5 text-2xl font-extrabold text-[#111827]">
          Inquiry received
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
          Thank you, <strong className="text-[#111827]">{submitted.name}</strong>
          . Your message has been recorded for our support team, and we will
          reply to <strong className="text-[#111827]">{submitted.email}</strong>{" "}
          during support hours ({COMPLIANCE_INFO.supportHours}).
        </p>
        <p className="mt-3 text-xs text-[#4B5563]">
          For urgent billing or onboarding questions, you can also email{" "}
          <a
            href={`mailto:${COMPLIANCE_INFO.supportEmail}`}
            className="font-semibold text-[#0F766E] underline underline-offset-2 hover:text-[#115E59]"
          >
            {COMPLIANCE_INFO.supportEmail}
          </a>{" "}
          or call/WhatsApp{" "}
          <a
            href={COMPLIANCE_INFO.supportPhoneHref}
            className="font-semibold text-[#0F766E] underline underline-offset-2 hover:text-[#115E59]"
          >
            {COMPLIANCE_INFO.supportPhone}
          </a>
          .
        </p>

        <button
          type="button"
          onClick={() => setSubmitted(null)}
          className="mt-6 inline-flex items-center rounded-full border border-[#E5E7EB] bg-[#F8F9FA] px-5 py-2.5 text-xs font-extrabold text-[#111827] transition-colors hover:bg-[#F0FDFA] hover:text-[#0F766E]"
        >
          Send another inquiry
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-7 shadow-xs sm:p-8"
    >
      <h2 className="text-xl font-extrabold text-[#111827]">
        Send us a message
      </h2>
      <p className="mt-1 text-sm text-[#4B5563]">
        Have a question about merchant setup, Razorpay billing, or wallet
        passes? Write to us below.
      </p>

      {error ? (
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-[#DC2626]/20 bg-red-50 px-4 py-3 text-xs font-semibold text-[#DC2626]"
        >
          {error}
        </div>
      ) : null}

      <div className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="contact-name"
            className="block text-xs font-bold uppercase tracking-wider text-[#4B5563]"
          >
            Name
          </label>
          <input
            id="contact-name"
            name="name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your full name"
            className="mt-1.5 w-full rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] px-4 py-3 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="contact-email"
            className="block text-xs font-bold uppercase tracking-wider text-[#4B5563]"
          >
            Email
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@yourbusiness.in"
            className="mt-1.5 w-full rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] px-4 py-3 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="contact-message"
            className="block text-xs font-bold uppercase tracking-wider text-[#4B5563]"
          >
            Message
          </label>
          <textarea
            id="contact-message"
            name="message"
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tell us about your business or how we can help..."
            className="mt-1.5 w-full rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] px-4 py-3 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15 focus:outline-none"
          />
        </div>
      </div>

      <button
        type="submit"
        className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0F766E] px-6 py-3.5 text-sm font-extrabold text-white shadow-xs transition-colors hover:bg-[#115E59]"
      >
        <Send className="h-4 w-4" />
        Send Inquiry
      </button>
    </form>
  );
}
