import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button, EmptyState, Tabs } from '@/components/ui';
import { ImagePlaceholder } from '@/components/motion/interactions';
describe('shared UI', () => {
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
