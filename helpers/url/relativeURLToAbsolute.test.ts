/**
 * This file is part of helpers4.
 * Copyright (C) 2025 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

/*
 * This program is under the terms of the GNU Lesser General Public License version 3
 * The full license information can be found in LICENSE in the root directory of this project.
 */
import { describe, expect, test, vi } from "vitest";
import { relativeURLToAbsolute } from "./relativeURLToAbsolute";

describe('relativeURLToAbsolute', () => {
    test("should use document.baseURI first", () => {
        global.document = {
            ...document,
            baseURI: "https://www.document.baseURI.com",
        };
        global.window = {
            ...window,
            location: {
                ...window.location,
                origin: "https://www.window.location.origin.com",
            },
        } as unknown as Window & typeof globalThis;

        expect(relativeURLToAbsolute("/test-url")).toBe(
            `${document.baseURI}/test-url`
        );
    });

    test("should use window.location.origin secondly", () => {
        global.document = {
            ...document,
            baseURI: undefined as unknown as string,
        };
        global.window = {
            ...window,
            location: {
                ...window.location,
                origin: "https://www.window.location.origin.com",
            },
        } as unknown as Window & typeof globalThis;

        expect(relativeURLToAbsolute("/test-url")).toBe(
            `${window.location.origin}/test-url`
        );
    });

    test("should clean URL", () => {
        global.document = {
            ...document,
            baseURI: "https://www.document.baseURI.com",
        };

        expect(relativeURLToAbsolute("test-url/////test")).toBe(
            `${document.baseURI}/test-url/test`
        );
    });

    describe('security edge cases', () => {
        test('should handle javascript: protocol in relative URL', () => {
            global.document = {
                ...document,
                baseURI: "https://www.example.com",
            };
            // javascript: in relative URL should be treated as path segment
            const result = relativeURLToAbsolute('javascript:alert(1)');
            expect(result).toContain('https://www.example.com');
            // It should be prefixed with the base URI, not execute as js
            expect(result).toBe('https://www.example.com/javascript:alert(1)');
        });

        test('should handle path traversal in relative URL', () => {
            global.document = {
                ...document,
                baseURI: "https://www.example.com",
            };
            const result = relativeURLToAbsolute('/../../../etc/passwd');
            expect(result).toContain('https://www.example.com');
        });

        test('should handle protocol-relative URL as path', () => {
            global.document = {
                ...document,
                baseURI: "https://www.example.com",
            };
            const result = relativeURLToAbsolute('//evil.com/steal');
            expect(result).toContain('https://www.example.com');
        });

        test('should handle data: URI in relative URL', () => {
            global.document = {
                ...document,
                baseURI: "https://www.example.com",
            };
            const result = relativeURLToAbsolute('data:text/html,<script>alert(1)</script>');
            expect(result).toContain('https://www.example.com');
        });

        test('should handle URL with null bytes', () => {
            global.document = {
                ...document,
                baseURI: "https://www.example.com",
            };
            const result = relativeURLToAbsolute('/path%00evil');
            expect(result).toBe('https://www.example.com/path%00evil');
        });
    });

    test("should use the given base, with no DOM at all", () => {
        vi.stubGlobal("document", undefined);
        vi.stubGlobal("window", undefined);
        expect(relativeURLToAbsolute("/api//data", "https://example.com/")).toBe("https://example.com/api/data");
        vi.unstubAllGlobals();
    });

    test.each([
        ["x", "https://a.b/c/page.html", "https://a.b/c/x"],
        ["x/y", "https://a.b/c/", "https://a.b/c/x/y"],
        ["./x", "https://a.b/c/page.html", "https://a.b/c/x"],
        ["../x", "https://a.b/c/d/page.html", "https://a.b/c/x"],
        ["../../../x", "https://a.b/c/page.html", "https://a.b/x"],
        ["..", "https://a.b/c/d/page.html", "https://a.b/c/"],
        [".", "https://a.b/c/page.html", "https://a.b/c/"],
        ["x/", "https://a.b/c/page.html", "https://a.b/c/x/"],
        ["/x", "https://a.b/c/page.html", "https://a.b/x"],
        ["?q=/../a//b", "https://a.b/c/page.html?p=1#top", "https://a.b/c/page.html?q=/../a//b"],
        ["#s", "https://a.b/c/page.html?p=1#top", "https://a.b/c/page.html?p=1#s"],
        ["", "https://a.b/c/page.html?p=1#top", "https://a.b/c/page.html?p=1"],
        ["x?q#s", "https://a.b/c/page.html?p=1", "https://a.b/c/x?q#s"],
        ["x", "https://a.b?p=/1/2", "https://a.b/x"],
    ])("should resolve %j on %j like a browser", (url, base, expected) => {
        expect(relativeURLToAbsolute(url, base)).toBe(expected);
    });

    test("should return a complete http(s) URL as it is", () => {
        expect(relativeURLToAbsolute("HTTPS://other.test/x", "https://a.b/c")).toBe("HTTPS://other.test/x");
        expect(relativeURLToAbsolute("http://other.test", "https://a.b/c")).toBe("http://other.test");
    });

    test("should stay on the site of the base for anything else", () => {
        expect(relativeURLToAbsolute("//evil.test/x", "https://a.b/c")).toBe("https://a.b/evil.test/x");
        expect(relativeURLToAbsolute("x//evil.test", "https://a.b/c")).toBe("https://a.b/x/evil.test");
        expect(relativeURLToAbsolute("xhttps://evil.test", "https://a.b/c")).toBe("https://a.b/xhttps:/evil.test");
    });

    test("should resolve on a base that is only a path", () => {
        expect(relativeURLToAbsolute("x", "/c/page.html")).toBe("/c/x");
        expect(relativeURLToAbsolute("x", "page.html")).toBe("/x");
    });

    test("should prefer the given base over the document", () => {
        global.document = { ...document, baseURI: "https://www.document.baseURI.com" };
        expect(relativeURLToAbsolute("/x", "https://other.test")).toBe("https://other.test/x");
    });

    test("should throw a TypeError without a base nor a document", () => {
        vi.stubGlobal("document", undefined);
        vi.stubGlobal("window", undefined);
        expect(() => relativeURLToAbsolute("/x")).toThrow(TypeError);
        vi.unstubAllGlobals();
    });
});
