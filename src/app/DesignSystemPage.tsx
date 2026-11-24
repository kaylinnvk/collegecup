import { useState } from 'react';
import { PageContainer, SectionHeading } from '@/components/layout/PageContainer';
import { AnimatedNumber, MotionReveal, StaggerContainer } from '@/components/motion';
import {
  AnimatedScore,
  CursorSpotlight,
  ImagePlaceholder,
  MagneticButton,
  TiltCard,
} from '@/components/motion/interactions';
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  ErrorState,
  Input,
  Select,
  Skeleton,
  Spinner,
  Tabs,
} from '@/components/ui';
export function DesignSystemPage() {
  const [tab, setTab] = useState('one');
  const [open, setOpen] = useState(false);
  return (
    <PageContainer>
      <SectionHeading
        eyebrow="DEVELOPMENT ONLY"
        title="Modern Championship system"
        description="Tokens and reusable primitives. This is not the final landing page."
      />
      <StaggerContainer className="showcase">
        <MotionReveal>
          <Card>
            <h2>Controls</h2>
            <div className="row wrap">
              <Button>Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="ghost">Ghost</Button>
              <Badge>Approved</Badge>
              <Spinner />
            </div>
            <Input aria-label="Example input" placeholder="Input" />
            <Select aria-label="Example select">
              <option>Select</option>
            </Select>
            <Tabs
              value={tab}
              onChange={setTab}
              items={[
                { value: 'one', label: 'Overall' },
                { value: 'two', label: 'Category' },
              ]}
            />
          </Card>
        </MotionReveal>
        <Card>
          <h2>Score update</h2>
          <strong className="display-number">
            <AnimatedNumber value={86} suffix=" pts" />
          </strong>
          <Skeleton className="skeleton-line" />
          <Button onClick={() => setOpen(true)}>Open dialog</Button>
        </Card>
        <EmptyState title="Ready for entries" description="Empty states guide the next action." />
        <ErrorState
          title="Something changed"
          description="Errors remain concise and recoverable."
        />
      </StaggerContainer>
      <section className="interaction-showcase">
        <p className="sports-kicker">POINTER + MOTION PRIMITIVES</p>
        <h2 className="sports-heading">PHYSICAL FEEDBACK</h2>
        <div className="interaction-showcase__grid">
          <TiltCard>
            <Card>
              <Badge>3D tilt</Badge>
              <h3>Collectible card behavior</h3>
              <AnimatedScore value={86} label="PTS" />
            </Card>
          </TiltCard>
          <CursorSpotlight>
            <Card>
              <Badge>Spotlight</Badge>
              <h3>Cursor-following emphasis</h3>
              <MagneticButton>
                <Button>Magnetic action</Button>
              </MagneticButton>
            </Card>
          </CursorSpotlight>
          <ImagePlaceholder label="Authorized sports photo placeholder" tone="navy" />
        </div>
      </section>
      <Dialog open={open} title="Physical-feeling panel" onClose={() => setOpen(false)}>
        <p>Escape closes this panel and focus returns to the invoking control.</p>
      </Dialog>
    </PageContainer>
  );
}
