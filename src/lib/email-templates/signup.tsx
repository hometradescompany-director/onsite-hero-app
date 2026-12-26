import * as React from 'react'

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Text,
} from '@react-email/components'

interface SignupEmailProps {
  siteName: string
  siteUrl: string
  recipient: string
  confirmationUrl: string
}

export const SignupEmail = ({
  siteName,
  siteUrl,
  recipient,
  confirmationUrl,
}: SignupEmailProps) => (
  <Html lang="en" dir="ltr">
    <Head>
      <style>{darkModeCss}</style>
    </Head>
    <Preview>Confirm your email for {siteName}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={brandMark}>ATLAS</Text>
        <Heading style={h1}>Confirm your email</Heading>
        <Text style={text}>
          Thanks for signing up for{' '}
          <Link href={siteUrl} style={link}>
            <strong>{siteName}</strong>
          </Link>
          !
        </Text>
        <Text style={text}>
          Please confirm your email address (
          <Link href={`mailto:${recipient}`} style={link}>
            {recipient}
          </Link>
          ) by clicking the button below:
        </Text>
        <Button className="dm-btn" style={button} href={confirmationUrl}>
          Verify Email
        </Button>
        <Text style={footer}>
          If you didn't create an account, you can safely ignore this email.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default SignupEmail

const main = {
  backgroundColor: '#ffffff',
  fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif",
}
const container = { padding: '32px 28px', maxWidth: '520px' }
const brandMark = {
  fontSize: '11px',
  fontWeight: '700' as const,
  letterSpacing: '0.16em',
  color: '#3b68e8',
  margin: '0 0 16px',
}
const h1 = {
  fontSize: '22px',
  fontWeight: '700' as const,
  letterSpacing: '-0.02em',
  color: '#141821',
  margin: '0 0 18px',
}
const text = {
  fontSize: '14px',
  color: '#4b5263',
  lineHeight: '1.6',
  margin: '0 0 20px',
}
const link = { color: '#141821', textDecoration: 'underline' }
const button = {
  backgroundColor: '#3b68e8',
  color: '#ffffff',
  fontSize: '14px',
  fontWeight: '600' as const,
  border: '1px solid #3b68e8',
  borderRadius: '10px',
  padding: '12px 22px',
  textDecoration: 'none',
}
const footer = { fontSize: '12px', color: '#858c9b', lineHeight: '1.5', margin: '28px 0 0' }
// Rendered as a text child, which React may HTML-escape: keep this CSS free of >, &, and quotes.
const darkModeCss = `
  @media (prefers-color-scheme: dark) {
    .dm-btn { background-color: #5c88f6 !important; border-color: #5c88f6 !important; color: #0f1216 !important; }
  }
  [data-ogsc] .dm-btn { background-color: #5c88f6 !important; border-color: #5c88f6 !important; color: #0f1216 !important; }
  [data-ogsb] .dm-btn { background-color: #5c88f6 !important; border-color: #5c88f6 !important; color: #0f1216 !important; }
`
