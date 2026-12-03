import Link from "next/link";
import { ChartNoAxesColumnIncreasing } from "lucide-react";

export function Brand() {
  return <Link href="/" className="brand">
    <span className="brand-mark"><ChartNoAxesColumnIncreasing size={19} strokeWidth={2.7} /></span>
    <span>AI Reporting<span className="brand-period">.</span></span>
  </Link>;
}
