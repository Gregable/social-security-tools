import { beforeEach, describe, expect, it, vitest } from 'vitest';
import { Birthdate } from '#lib/birthday.ts';
import { IntegrationContext } from '#lib/components/integrations/integration-context.ts';
import { Money } from '#lib/money.ts';
import { MonthDate } from '#lib/month-time.ts';
import { Recipient } from '#lib/recipient.ts';

describe('IntegrationContext', () => {
  // The filing date of whichever person a test is not asking about.
  const otherFilingDate = MonthDate.initFromYearsMonths({
    years: 2031,
    months: 2,
  });

  // Create test recipients with different earnings
  let higherEarningRecipient: Recipient;
  let lowerEarningRecipient: Recipient;

  beforeEach(() => {
    // Create recipients with different PIAs to ensure clear higher/lower earner distinction
    higherEarningRecipient = new Recipient();
    higherEarningRecipient.setPia(Money.from(3000));
    higherEarningRecipient.birthdate = Birthdate.FromYMD(1960, 0, 15); // Jan 15, 1960

    lowerEarningRecipient = new Recipient();
    lowerEarningRecipient.setPia(Money.from(1500));
    lowerEarningRecipient.birthdate = Birthdate.FromYMD(1962, 5, 20); // Jun 20, 1962
  });

  describe('when no spouse', () => {
    it('should return recipient for higherEarner', () => {
      const context = new IntegrationContext(higherEarningRecipient, null);

      expect(context.higherEarner()).toBe(higherEarningRecipient);
    });

    it('should return null for lowerEarner', () => {
      const context = new IntegrationContext(higherEarningRecipient, null);

      expect(context.lowerEarner()).toBeNull();
    });

    it('should return recipient filing date for higherEarnerFilingDate', () => {
      const filingDate = MonthDate.initFromYearsMonths({
        years: 2027,
        months: 0,
      });

      const context = new IntegrationContext(higherEarningRecipient, null);

      expect(context.higherEarnerFilingDate(filingDate, otherFilingDate)).toBe(
        filingDate
      );
    });

    it('should return null for lowerEarnerFilingDate', () => {
      const context = new IntegrationContext(higherEarningRecipient, null);

      expect(context.lowerEarnerFilingDate(otherFilingDate, null)).toBeNull();
    });

    it('should return true for isRecipientHigherEarner', () => {
      const context = new IntegrationContext(higherEarningRecipient, null);

      expect(context.isRecipientHigherEarner()).toBe(true);
    });

    it('should return false for isRecipientLowerEarner', () => {
      const context = new IntegrationContext(higherEarningRecipient, null);

      expect(context.isRecipientLowerEarner()).toBe(false);
    });

    // A component's `$spouse` is undefined when its `spouse` prop is null.
    it('treats an undefined spouse the same as null', () => {
      const context = new IntegrationContext(higherEarningRecipient, undefined);

      expect(context.spouse).toBeNull();
      expect(context.higherEarner()).toBe(higherEarningRecipient);
      expect(context.lowerEarner()).toBeNull();
      expect(context.isRecipientHigherEarner()).toBe(true);
      expect(context.isRecipientLowerEarner()).toBe(false);
    });
  });

  describe('when recipient is higher earner', () => {
    it('should return recipient for higherEarner', () => {
      const context = new IntegrationContext(
        higherEarningRecipient,
        lowerEarningRecipient
      );

      expect(context.higherEarner()).toBe(higherEarningRecipient);
    });

    it('should return spouse for lowerEarner', () => {
      const context = new IntegrationContext(
        higherEarningRecipient,
        lowerEarningRecipient
      );

      expect(context.lowerEarner()).toBe(lowerEarningRecipient);
    });

    it('should return recipient filing date for higherEarnerFilingDate', () => {
      const filingDate = MonthDate.initFromYearsMonths({
        years: 2027,
        months: 0,
      });

      const context = new IntegrationContext(
        higherEarningRecipient,
        lowerEarningRecipient
      );

      expect(context.higherEarnerFilingDate(filingDate, otherFilingDate)).toBe(
        filingDate
      );
    });

    it('should return spouse filing date for lowerEarnerFilingDate', () => {
      const filingDate = MonthDate.initFromYearsMonths({
        years: 2029,
        months: 5,
      });

      const context = new IntegrationContext(
        higherEarningRecipient,
        lowerEarningRecipient
      );

      expect(context.lowerEarnerFilingDate(otherFilingDate, filingDate)).toBe(
        filingDate
      );
    });

    it('should return true for isRecipientHigherEarner', () => {
      const context = new IntegrationContext(
        higherEarningRecipient,
        lowerEarningRecipient
      );

      expect(context.isRecipientHigherEarner()).toBe(true);
    });

    it('should return false for isRecipientLowerEarner', () => {
      const context = new IntegrationContext(
        higherEarningRecipient,
        lowerEarningRecipient
      );

      expect(context.isRecipientLowerEarner()).toBe(false);
    });
  });

  describe('when spouse is higher earner', () => {
    it('should return spouse for higherEarner', () => {
      const context = new IntegrationContext(
        lowerEarningRecipient,
        higherEarningRecipient
      );

      expect(context.higherEarner()).toBe(higherEarningRecipient);
    });

    it('should return recipient for lowerEarner', () => {
      const context = new IntegrationContext(
        lowerEarningRecipient,
        higherEarningRecipient
      );

      expect(context.lowerEarner()).toBe(lowerEarningRecipient);
    });

    it('should return spouse filing date for higherEarnerFilingDate', () => {
      const filingDate = MonthDate.initFromYearsMonths({
        years: 2027,
        months: 0,
      });

      const context = new IntegrationContext(
        lowerEarningRecipient,
        higherEarningRecipient
      );

      expect(context.higherEarnerFilingDate(otherFilingDate, filingDate)).toBe(
        filingDate
      );
    });

    it('should return recipient filing date for lowerEarnerFilingDate', () => {
      const filingDate = MonthDate.initFromYearsMonths({
        years: 2029,
        months: 5,
      });

      const context = new IntegrationContext(
        lowerEarningRecipient,
        higherEarningRecipient
      );

      expect(context.lowerEarnerFilingDate(filingDate, otherFilingDate)).toBe(
        filingDate
      );
    });

    it('should return false for isRecipientHigherEarner', () => {
      const context = new IntegrationContext(
        lowerEarningRecipient,
        higherEarningRecipient
      );

      expect(context.isRecipientHigherEarner()).toBe(false);
    });

    it('should return true for isRecipientLowerEarner', () => {
      const context = new IntegrationContext(
        lowerEarningRecipient,
        higherEarningRecipient
      );

      expect(context.isRecipientLowerEarner()).toBe(true);
    });
  });

  describe('static copyToClipboard', () => {
    it('should call navigator.clipboard.writeText with the provided value', () => {
      // Mock the clipboard API
      const writeTextMock = vitest.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: writeTextMock },
        writable: true,
        configurable: true,
      });

      const testValue = 'test clipboard content';
      IntegrationContext.copyToClipboard(testValue);

      expect(writeTextMock).toHaveBeenCalledWith(testValue);
    });

    it('should handle missing clipboard API gracefully', () => {
      // Remove clipboard API
      const originalClipboard = navigator.clipboard;
      Object.defineProperty(navigator, 'clipboard', {
        value: undefined,
        writable: true,
        configurable: true,
      });

      // Should not throw
      expect(() => {
        IntegrationContext.copyToClipboard('test');
      }).not.toThrow();

      // Restore
      Object.defineProperty(navigator, 'clipboard', {
        value: originalClipboard,
        writable: true,
        configurable: true,
      });
    });
  });

  describe('benefit calculation methods', () => {
    describe('getLowerEarnerPersonalBenefit', () => {
      it('should return monthly Money for lower earner personal benefit', () => {
        const context = new IntegrationContext(
          higherEarningRecipient,
          lowerEarningRecipient
        );
        const filingDate = MonthDate.initFromYearsMonths({
          years: 2028,
          months: 6,
        });

        const result = context.getLowerEarnerPersonalBenefit(filingDate);

        expect(result).toBeInstanceOf(Money);
        expect(result.cents()).toBeGreaterThan(0);
      });
    });

    describe('getLowerEarnerCombinedBenefit', () => {
      const higherAtFra = MonthDate.initFromYearsMonths({
        years: 2027,
        months: 0,
      });
      const lowerAtFra = MonthDate.initFromYearsMonths({
        years: 2029,
        months: 5,
      });

      beforeEach(() => lowerEarningRecipient.setPia(Money.from(1000)));

      it("starts at the lower earner's filing date when they file last", () => {
        const context = new IntegrationContext(
          higherEarningRecipient,
          lowerEarningRecipient
        );
        // $1,000 of their own, and half of $3,000 minus $1,000 as a spouse.
        const result = context.getLowerEarnerCombinedBenefit(
          higherAtFra,
          lowerAtFra
        );
        expect(result?.monthlyBenefit.value()).toBe(1500);
        expect(result?.startDate).toEqual(lowerAtFra);
      });

      it("keeps the own benefit's reduction when the higher earner files last", () => {
        // The lower earner files 24 months early, for 13.33% less: $866. The
        // $500 spousal benefit starts at their own full retirement age, when
        // the higher earner files, so it is not reduced.
        const twoYearsEarly = MonthDate.initFromYearsMonths({
          years: 2027,
          months: 5,
        });
        const context = new IntegrationContext(
          lowerEarningRecipient,
          higherEarningRecipient
        );
        const result = context.getLowerEarnerCombinedBenefit(
          twoYearsEarly,
          lowerAtFra
        );
        expect(result?.monthlyBenefit.value()).toBe(1366);
        expect(result?.startDate).toEqual(lowerAtFra);
      });

      it('is the own benefit at its own start without a spousal benefit', () => {
        lowerEarningRecipient.setPia(Money.from(1500));
        const context = new IntegrationContext(
          higherEarningRecipient,
          lowerEarningRecipient
        );
        const higherAt70 = MonthDate.initFromYearsMonths({
          years: 2030,
          months: 0,
        });
        const result = context.getLowerEarnerCombinedBenefit(
          higherAt70,
          lowerAtFra
        );
        expect(result?.monthlyBenefit.value()).toBe(1500);
        expect(result?.startDate).toEqual(lowerAtFra);
      });

      it('returns null without a spouse or a lower earner filing date', () => {
        expect(
          new IntegrationContext(
            higherEarningRecipient,
            null
          ).getLowerEarnerCombinedBenefit(higherAtFra, lowerAtFra)
        ).toBeNull();
        expect(
          new IntegrationContext(
            higherEarningRecipient,
            lowerEarningRecipient
          ).getLowerEarnerCombinedBenefit(higherAtFra, null)
        ).toBeNull();
      });
    });

    describe('getHigherEarnerPersonalBenefit', () => {
      it('should return monthly Money for higher earner personal benefit', () => {
        const context = new IntegrationContext(
          higherEarningRecipient,
          lowerEarningRecipient
        );
        const filingDate = MonthDate.initFromYearsMonths({
          years: 2027,
          months: 0,
        });

        const result = context.getHigherEarnerPersonalBenefit(filingDate);

        expect(result).toBeInstanceOf(Money);
        expect(result.cents()).toBeGreaterThan(0);
      });
    });

    describe('spousalBenefitFor', () => {
      // Each at full retirement age (67).
      const higherAtFra = MonthDate.initFromYearsMonths({
        years: 2027,
        months: 0,
      });
      const lowerAtFra = MonthDate.initFromYearsMonths({
        years: 2029,
        months: 5,
      });

      it('starts when both have filed, at half the higher PIA minus the lower PIA', () => {
        lowerEarningRecipient.setPia(Money.from(1000));
        const context = new IntegrationContext(
          higherEarningRecipient,
          lowerEarningRecipient
        );

        const result = context.spousalBenefitFor(higherAtFra, lowerAtFra);

        expect(result?.startDate).toEqual(lowerAtFra);
        expect(result?.monthlyBenefit.value()).toBe(500);
      });

      it('returns null when the spousal benefit would be $0', () => {
        // Lower PIA 1500 is already half of the higher PIA 3000.
        const context = new IntegrationContext(
          higherEarningRecipient,
          lowerEarningRecipient
        );
        expect(context.spousalBenefitFor(higherAtFra, lowerAtFra)).toBeNull();
      });

      it('returns null without a spouse', () => {
        const context = new IntegrationContext(higherEarningRecipient, null);
        expect(context.spousalBenefitFor(higherAtFra, lowerAtFra)).toBeNull();
      });

      it('matches getLowerEarnerSpousalBenefit, which takes dates by person', () => {
        lowerEarningRecipient.setPia(Money.from(1000));
        const expected = new IntegrationContext(
          higherEarningRecipient,
          lowerEarningRecipient
        ).spousalBenefitFor(higherAtFra, lowerAtFra);
        expect(expected).not.toBeNull();

        const recipientIsHigher = new IntegrationContext(
          higherEarningRecipient,
          lowerEarningRecipient
        );
        expect(
          recipientIsHigher.getLowerEarnerSpousalBenefit(
            higherAtFra,
            lowerAtFra
          )
        ).toEqual(expected);

        const spouseIsHigher = new IntegrationContext(
          lowerEarningRecipient,
          higherEarningRecipient
        );
        expect(
          spouseIsHigher.getLowerEarnerSpousalBenefit(lowerAtFra, higherAtFra)
        ).toEqual(expected);
      });

      it('pairs with the personal benefit after all delayed credits apply', () => {
        // The lower earner files for their own benefit at 68, in June 2030.
        // Credits for June-December 2029 apply at filing; credits for
        // January-May 2030 apply the next January. The spousal benefit is
        // half the higher PIA minus the credited personal benefit, so it is
        // $453 in the first months and $420 from January 2031 on. The steady
        // amount, $420, is the one to pair with the $1,080 personal benefit.
        lowerEarningRecipient.setPia(Money.from(1000));
        const lowerAt68 = MonthDate.initFromYearsMonths({
          years: 2030,
          months: 5,
        });
        const context = new IntegrationContext(
          higherEarningRecipient,
          lowerEarningRecipient
        );

        const spousal = context.spousalBenefitFor(higherAtFra, lowerAt68);
        const personal = context.getLowerEarnerPersonalBenefit(lowerAt68);

        expect(personal.value()).toBe(1080);
        expect(spousal?.startDate).toEqual(lowerAt68);
        expect(spousal?.monthlyBenefit.value()).toBe(420);
      });
    });
  });
});
