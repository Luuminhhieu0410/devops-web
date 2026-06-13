import React from 'react';
import { Analytics } from '@vercel/analytics/react';

export default function Root({ children }) {
    console.log('log debug')
    return (
        <>
            {children}
            <Analytics />
        </>
    );
}