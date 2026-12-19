import { render, screen } from '@testing-library/react';
import App from './App';
import { MEETING_CODE_RE, generateMeetingCode } from './utils/meetingCode';

test('landing page shows the app name and a way in', () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: 'Huddle' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /get started/i })).toBeInTheDocument();
});

test('generated meeting codes pass validation and are different each time', () => {
  const a = generateMeetingCode();
  const b = generateMeetingCode();
  expect(a).toMatch(MEETING_CODE_RE);
  expect(a).not.toBe(b);
});
