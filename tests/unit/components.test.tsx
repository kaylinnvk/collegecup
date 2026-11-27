import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CollegeEmblem, MatchCard } from '@/components/shared';
import { Button, Dialog, EmptyState, StatusBadge, Tabs, Toast } from '@/components/ui';
import { COLLEGES } from '@/constants/product';
import { ImagePlaceholder } from '@/components/motion/interactions';
describe('shared UI', () => {
  it.each([
    { slug: 'shaw', image: 'shaw.png', blueBackground: false },
    { slug: 'diligentia', image: 'diligentia.png', blueBackground: false },
    { slug: 'muse', image: 'muse.png', blueBackground: false },
    { slug: 'harmonia', image: 'harmonia.png', blueBackground: false },
    { slug: 'ling', image: 'ling.png', blueBackground: true },
    { slug: 'minerva', image: 'minerva.png', blueBackground: true },
    { slug: 'duan-family', image: 'duan.png', blueBackground: false },
    { slug: 'eighth', image: 'eighth.png', blueBackground: false },
  ])('renders the $slug college emblem', ({ slug, image, blueBackground }) => {
    const college = COLLEGES.find((item) => item.slug === slug);
    if (!college) {
      throw new Error(`Missing college fixture for ${slug}`);
    }

    const { container } = render(<CollegeEmblem college={college} />);
    expect(screen.getByRole('img', { name: `${college.nameEn} college badge` })).toHaveAttribute(
      'src',
      `/images/colleges/${image}`,
    );
    const emblem = container.querySelector('.emblem');
    expect(emblem).not.toBeNull();
    if (blueBackground) {
      expect(emblem).toHaveClass('emblem--blue');
    } else {
      expect(emblem).not.toHaveClass('emblem--blue');
    }
  });

  it('supports keyboard button activation', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Join</Button>);
    await userEvent.setup().tab();
    await userEvent.setup().keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledOnce();
  });
  it('renders empty state copy', () => {
    render(<EmptyState title="No events" description="Try another filter" />);
    expect(screen.getByRole('heading', { name: 'No events' })).toBeInTheDocument();
    expect(document.querySelector('.state__icon svg')).toBeInTheDocument();
  });
  it('supports contextual empty-state icons and optional content', () => {
    render(<EmptyState icon={<span data-testid="empty-icon" />} />);
    expect(screen.getByTestId('empty-icon')).toBeInTheDocument();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
  it('renders an accessible dialog with optional description and actions', async () => {
    const onClose = vi.fn();
    render(
      <Dialog
        open
        title="Publish standings?"
        description="Students will see the update."
        footer={<Button>Publish</Button>}
        onClose={onClose}
      />,
    );
    expect(screen.getByRole('dialog', { name: 'Publish standings?' })).toHaveAccessibleDescription(
      'Students will see the update.',
    );
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await userEvent.keyboard('{Tab}{Tab}');
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledOnce();
  });
  it('renders an athletic live badge and dismissible toast', async () => {
    const onDismiss = vi.fn();
    const { container } = render(
      <>
        <StatusBadge tone="live">Live</StatusBadge>
        <StatusBadge tone="success">已发布</StatusBadge>
        <Toast onDismiss={onDismiss}>Fixture updated</Toast>
      </>,
    );
    expect(screen.getByText('Live').parentElement).toHaveClass(
      'status-badge--live',
    );
    expect(container.querySelector('.status-badge--live i')).toBeInTheDocument();
    expect(screen.getByText('已发布').parentElement).toHaveClass(
      'status-badge--success',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));
    expect(onDismiss).toHaveBeenCalledOnce();
  });
  it('uses the shared status badge for match cards', () => {
    const { container } = render(
      <MatchCard title="Track finals" status="live" home="Shaw" away="Diligentia" />,
    );
    expect(screen.getByText('live').parentElement).toHaveClass('status-badge', 'status-badge--live');
    expect(container.querySelector('.match-card .status-badge--live i')).toBeInTheDocument();
  });
  it('changes tabs', async () => {
    const onChange = vi.fn();
    render(
      <Tabs
        value="one"
        onChange={onChange}
        items={[
          { value: 'one', label: 'One' },
          { value: 'two', label: 'Two' },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole('tab', { name: 'Two' }));
    expect(onChange).toHaveBeenCalledWith('two');
  });
  it('labels replaceable media placeholders accessibly', () => {
    render(<ImagePlaceholder label="Track event placeholder" />);
    expect(screen.getByRole('img', { name: 'Track event placeholder' })).toBeInTheDocument();
    expect(screen.getByText(/replace with authorized event photo/i)).toBeInTheDocument();
  });
});
