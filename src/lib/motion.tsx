/* eslint-disable react-refresh/only-export-components */
import React, { forwardRef } from 'react';

export const AnimatePresence: React.FC<{ children?: React.ReactNode; mode?: string; initial?: boolean }> = ({ children }) => {
  return <>{children}</>;
};

const createMotionComponent = (Tag: string) => {
  const Component = forwardRef<any, any>(({ initial, animate, exit, transition, whileHover, whileTap, layout, layoutId, ...props }, ref) => {
    return React.createElement(Tag, { ref, ...props });
  });
  Component.displayName = `motion.${Tag}`;
  return Component;
};

export const motion = {
  div: createMotionComponent('div'),
  img: createMotionComponent('img'),
  button: createMotionComponent('button'),
  span: createMotionComponent('span'),
  p: createMotionComponent('p'),
  section: createMotionComponent('section'),
  article: createMotionComponent('article'),
  ul: createMotionComponent('ul'),
  li: createMotionComponent('li'),
  a: createMotionComponent('a'),
  nav: createMotionComponent('nav'),
  header: createMotionComponent('header'),
  footer: createMotionComponent('footer'),
  main: createMotionComponent('main'),
};

export default motion;
