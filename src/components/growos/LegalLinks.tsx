import { PRIVACY_URL, TERMS_URL } from '../../../shared/catalog';

/** Terms and privacy side by side, wherever somebody buys or looks for help. */
export default function LegalLinks() {
  return (
    <nav aria-label="Terms and privacy" className="flex justify-center gap-6 text-xs text-muted-foreground">
      <a href={TERMS_URL} target="_blank" rel="noopener" className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center underline underline-offset-2 hover:text-foreground">Terms</a>
      <a href={PRIVACY_URL} target="_blank" rel="noopener" className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center underline underline-offset-2 hover:text-foreground">Privacy</a>
    </nav>
  );
}
