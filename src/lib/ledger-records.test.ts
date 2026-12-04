import { describe, expect, it } from "vitest";
import { canCorrect } from "./ledger-records";
const now=Date.parse("2026-12-02T03:24:00Z");
const own={created_by:"staff-a",created_at:"2026-11-30T03:24:00Z",status:"finalized"};
describe("Financial correction eligibility",()=>{
 it("allows staff to correct their own record at exactly 48 hours",()=>expect(canCorrect(own,"staff-a",false,now)).toBe(true));
 it("rejects staff corrections beyond 48 hours",()=>expect(canCorrect(own,"staff-a",false,now+1)).toBe(false));
 it("rejects corrections to a colleague's record",()=>expect(canCorrect(own,"staff-b",false,now)).toBe(false));
 it("allows owner corrections after the staff window",()=>expect(canCorrect(own,"owner",true,now+86400000)).toBe(true));
 it("never allows a cancelled purchase to be corrected",()=>expect(canCorrect({...own,status:"cancelled"},"owner",true,now)).toBe(false));
});
