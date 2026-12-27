import { pageMetadata } from "@/lib/page-metadata"
import type { Metadata } from "next"
import Link from "next/link"
import FooterSection from "@/components/footer-section"
import PublicHeader from "@/components/public-header"
import LegalArticle, { type LegalSection } from "@/components/routes/legal-article"
import RouteShell from "@/components/routes/route-shell"
import { inlineLink } from "@/components/routes/tokens"

export const metadata: Metadata = pageMetadata({
  title: "Delete your account",
  description:
    "Delete a OneCommit account in the app, or email us to request deletion. See what deletion removes and what can stay.",
  path: "/delete-account",
})

const sections: LegalSection[] = [
  {
    title: "Delete in the app",
    content: (
      <>
        <p>Open OneCommit, go to Settings and choose <strong>Delete account</strong>. Review the details and confirm your choice. You cannot undo deletion.</p>
        <p className="mt-4">Removing the app from your phone leaves your account in place.</p>
      </>
    ),
  },
  {
    title: "Request deletion without the app",
    content: (
      <>
        <p>
          Email <a href="mailto:privacy@onecommit.us?subject=Delete%20my%20OneCommit%20account" className={inlineLink}>
            privacy@onecommit.us
          </a> from your account address and ask us to delete your account. Never send a password or a sign-in code.
        </p>
        <p className="mt-4">
          Parents and guardians can use the same address to request deletion for their athlete.
          We check your relationship to the athlete before we act on that request.
        </p>
      </>
    ),
  },
  {
    title: "What happens to my data?",
    content: (
      <>
        <p>
          Deletion removes your account, profile, school matches, drafts, connected mailbox credentials and saved
          messages from our active database. It does not recall email or remove messages from anyone’s mailbox.
          If you connected Outlook, OneCommit’s permission stays in your Microsoft account until you remove it there.
        </p>
        <p className="mt-4">
          A few limited records can remain, including logs and records held by other companies we use.
        </p>
      </>
    ),
  },
]

export default function DeleteAccountPage() {
  return (
    <RouteShell>
      <PublicHeader accessSource="delete_account_header" />
      <main id="main-content" tabIndex={-1} className="px-4 pb-24 pt-28 sm:px-6 sm:pt-32 lg:pb-32">
        <LegalArticle
          title="Delete your account"
          meta="You can delete your account in the app or ask us by email."
          idPrefix="delete-account"
          sections={sections}
        >
          <p>
            Our{" "}
            <Link href="/privacy" className={inlineLink}>
              Privacy Policy
            </Link>{" "}
            explains your rights, including how to ask for a copy of your data.
          </p>
        </LegalArticle>
      </main>
      <FooterSection />
    </RouteShell>
  )
}
