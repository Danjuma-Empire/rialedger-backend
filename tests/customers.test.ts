import { describe, expect, it } from "vitest";
import { customerSchema } from "../src/customers.js";

describe("workspace customer directory", () => {
  it("accepts a customer with optional contact details", () => {
    const customer = customerSchema.parse({
      workspaceId: "11111111-1111-4111-8111-111111111111",
      fullName: "Amaka Okafor",
      phone: "+234 801 000 0000",
      handleOrEmail: "amaka@example.com",
    });
    expect(customer.fullName).toBe("Amaka Okafor");
  });

  it("rejects an empty customer name", () => {
    expect(() => customerSchema.parse({ workspaceId: "11111111-1111-4111-8111-111111111111", fullName: " " })).toThrow();
  });
});
