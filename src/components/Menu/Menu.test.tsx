import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Menu } from './Menu';

/*
 * Focus movement and ARIA wiring, which is all of what makes a menu a menu and
 * none of what TypeScript or ESLint can see. Real DOM focus is the cursor here
 * (see the note at the top of useMenu.ts), so "which element has focus" is the
 * assertion that matters throughout.
 *
 * The submenu and search cases carry the most weight, because both fail
 * silently in the same shape: a key handled by the wrong menu still looks like
 * a working menu, it just moves focus somewhere the user did not ask for.
 *
 * Not covered on purpose: the side, alignment and colour classes (utils/
 * variants.test.ts tests the mapper once), pointer-driven submenu opening —
 * hover intent is a timer, and a fake-timer assertion would test the timer —
 * and Tab-to-exit, which leans on the browser computing the next tab stop after
 * we move focus synchronously, so jsdom would only confirm userEvent's
 * emulation of it.
 */

function Fixture() {
  return (
    <Menu>
      <Menu.Target>
        <button>Actions</button>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item>Edit</Menu.Item>
        <Menu.Item disabled>Duplicate</Menu.Item>
        <Menu.Divider />
        {/* Sections either side of the label, so typeahead has something to
            trip on. */}
        <Menu.Item color="danger" leftSection="🗑" rightSection="⌫">
          Delete
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}

function SubFixture() {
  return (
    <Menu>
      <Menu.Target>
        <button>Actions</button>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item>Undo</Menu.Item>
        <Menu.Sub>
          <Menu.Sub.Target>
            <Menu.Sub.Item>Share</Menu.Sub.Item>
          </Menu.Sub.Target>
          <Menu.Sub.Dropdown>
            <Menu.Item>Email</Menu.Item>
            <Menu.Item>Copy link</Menu.Item>
          </Menu.Sub.Dropdown>
        </Menu.Sub>
      </Menu.Dropdown>
    </Menu>
  );
}

function SearchFixture() {
  const [query, setQuery] = React.useState('');
  return (
    <Menu>
      <Menu.Target>
        <button>Filter</button>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Search
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
        />
        <Menu.Item>Drafts</Menu.Item>
        <Menu.Item>Published</Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}

describe('Menu', () => {
  it('points the target at the dropdown only while the dropdown exists', async () => {
    render(<Fixture />);
    const target = screen.getByRole('button', { name: 'Actions' });

    // A dangling aria-controls — an id no element has — is reported as an error
    // by some screen readers, so it is absent rather than always present.
    expect(target).not.toHaveAttribute('aria-controls');

    await userEvent.click(target);
    // The target's own text names the menu: "Actions menu", not just "menu".
    expect(screen.getByRole('menu')).toHaveAccessibleName('Actions');
  });

  it('opens onto the first item and steps past disabled ones', async () => {
    render(<Fixture />);
    const target = screen.getByRole('button', { name: 'Actions' });

    await userEvent.click(target);
    expect(screen.getByRole('menuitem', { name: 'Edit' })).toHaveFocus();

    // Duplicate sits between these two and is disabled, so it is not a stop.
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveFocus();

    // Escape must land the user somewhere predictable, which is where they were.
    await userEvent.keyboard('{Escape}');
    expect(target).toHaveFocus();
  });

  it('matches typeahead against the label, not the sections', async () => {
    render(<Fixture />);
    await userEvent.click(screen.getByRole('button', { name: 'Actions' }));

    // "Delete" renders as 🗑 Delete ⌫, so a match on the item's whole
    // textContent would never see a leading "d".
    await userEvent.keyboard('d');
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveFocus();
  });

  it('ignores a click on a disabled item without dismissing the menu', async () => {
    render(<Fixture />);
    await userEvent.click(screen.getByRole('button', { name: 'Actions' }));

    // aria-disabled keeps the item in the accessibility tree, which means real
    // clicks still arrive and have to be turned away in the handler.
    await userEvent.click(screen.getByRole('menuitem', { name: 'Duplicate' }));

    expect(screen.getByRole('menu')).toBeInTheDocument();
  });

  it('toggles an uncontrolled checkbox item without closing the menu', async () => {
    render(
      <Menu>
        <Menu.Target>
          <button>View</button>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.CheckboxItem>Grid</Menu.CheckboxItem>
          <Menu.Item>Reset</Menu.Item>
        </Menu.Dropdown>
      </Menu>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'View' }));

    await userEvent.click(
      screen.getByRole('menuitemcheckbox', { name: 'Grid', checked: false }),
    );
    expect(
      screen.getByRole('menuitemcheckbox', { name: 'Grid' }),
    ).toBeChecked();
    // Ticking two or three boxes in a row is the normal use of a checkbox item,
    // so unlike a plain action it must not dismiss the menu.
    expect(screen.getByRole('menu')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('menuitem', { name: 'Reset' }));
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('gives a submenu ownership of its own arrow keys and Escape', async () => {
    render(<SubFixture />);
    await userEvent.click(screen.getByRole('button', { name: 'Actions' }));

    await userEvent.keyboard('{ArrowDown}');
    const share = screen.getByRole('menuitem', { name: 'Share' });
    expect(share).toHaveFocus();

    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getAllByRole('menu')).toHaveLength(2);

    /*
     * The submenu's dropdown is a DOM descendant of the parent's, so both
     * keydown handlers see this key. Landing on "Copy link" proves two things
     * at once: ArrowRight put focus on "Email" inside the submenu, and the
     * parent did not also step its own list.
     */
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Copy link' })).toHaveFocus();

    // One Escape steps out one level. Without the stopPropagation in
    // getSubDropdownProps this would close the whole menu instead.
    await userEvent.keyboard('{Escape}');
    expect(screen.getAllByRole('menu')).toHaveLength(1);
    expect(share).toHaveFocus();
  });

  it('lets the search box keep the keystrokes typeahead would have eaten', async () => {
    render(<SearchFixture />);
    await userEvent.click(screen.getByRole('button', { name: 'Filter' }));

    const search = screen.getByRole('searchbox');
    // The search box takes the opening focus; sending it to the first row
    // instead would route the user's first keystrokes into typeahead.
    expect(search).toHaveFocus();

    await userEvent.keyboard('d');
    // Typeahead would have called preventDefault and moved focus to "Drafts",
    // swallowing the character on its way past.
    expect(search).toHaveFocus();
    expect(search).toHaveValue('d');
  });

  it('names a context menu, which has no target text to be named by', async () => {
    render(
      <Menu>
        <Menu.ContextMenu>
          <div>Canvas</div>
        </Menu.ContextMenu>
        <Menu.Dropdown>
          <Menu.Item>Paste</Menu.Item>
        </Menu.Dropdown>
      </Menu>,
    );

    fireEvent.contextMenu(screen.getByText('Canvas'));

    // aria-labelledby would point at an id nothing owns here, so the dropdown
    // has to label itself instead.
    expect(await screen.findByRole('menu')).toHaveAccessibleName(
      'Context menu',
    );
  });
});
