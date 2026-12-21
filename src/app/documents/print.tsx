"use client";

export function Print() {
  return <button onClick={()=>window.print()}>Print / Save as PDF</button>;
}
