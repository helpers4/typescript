/**
 * This file is part of helpers4.
 * Copyright (C) 2025 baxyz
 * SPDX-License-Identifier: LGPL-3.0-or-later
 */

/*
 * This program is under the terms of the GNU Lesser General Public License version 3
 * The full license information can be found in LICENSE in the root directory of this project.
 */

import { isPlainObject } from '../guard/isPlainObject';

/**
 * Options of {@link extractErrorMessage}.
 * @since 3.1.13
 */
export interface ExtractErrorMessageOptions {
    /**
     * Whether the message of an `Error` starts with its name, as `String(error)` writes it
     * (`'TypeError: x is not a function'`). Defaults to `true`. With `false`, only an `Error`
     * without a message gives its name.
     */
    withName?: boolean;
    /** What to return when no message is found: `true` for the error as JSON, or a text. */
    fallback?: boolean | string;
}

/**
 * Convert an error to a readable message.
 *
 * @param error an error
 * @param stringify stringifies the error if no extractable message is found
 * @returns a readable message or a stringified error if stringify is true, otherwise undefined
 * @since 1.0.0
 */
export function extractErrorMessage(error: unknown, stringify: true | string): string;

/**
 * Convert an error to a readable message.
 *
 * @param error an error
 * @param stringify stringifies the error if no extractable message is found
 * @returns a readable message or a stringified error if stringify is true, otherwise undefined
 * @since 1.0.0
 */
export function extractErrorMessage(error?: unknown, stringify?: boolean | string): string | undefined;

/**
 * Convert an error to a readable message.
 *
 * @param error an error
 * @param options whether to keep the name of an `Error`, and what to return when no message is
 *   found, see {@link ExtractErrorMessageOptions}
 * @returns a readable message, or else the fallback, `undefined` without one
 * @example
 * extractErrorMessage(new TypeError('not a number')) // => 'TypeError: not a number'
 * extractErrorMessage(new TypeError('not a number'), { withName: false }) // => 'not a number'
 * extractErrorMessage({}, { fallback: 'Unknown error' }) // => 'Unknown error'
 * @since 3.1.13
 */
export function extractErrorMessage(error: unknown, options: ExtractErrorMessageOptions & { fallback: true | string }): string;
export function extractErrorMessage(error: unknown, options: ExtractErrorMessageOptions): string | undefined;

/**
 * Convert an error to a readable message.
 *
 * @param error an error
 * @param stringifyOrOptions stringifies the error if no extractable message is found, or the options
 * @returns a readable message or a stringified error if stringify is true, otherwise undefined
 * @since 1.0.0
 */
export function extractErrorMessage(error?: unknown, stringifyOrOptions?: boolean | string | ExtractErrorMessageOptions): string | undefined {
    const options = typeof stringifyOrOptions === "object" ? stringifyOrOptions : { fallback: stringifyOrOptions };
    const stringify = options.fallback;

    // Create a control return
    const controlReturn: (message: string | undefined) => string | undefined =
        stringify === true
            ? (a) => a ?? JSON.stringify(error)
            : typeof stringify === "string"
                ? (a) => a ?? stringify
                : (a) => a;

    // Pre-requisite: error
    if (!error) {
        return controlReturn(undefined);
    }

    // Pre-requisite: not a string
    if (typeof error === "string") {
        return error;
    }

    // Handle Error instances early (before isObject check)
    if (error instanceof Error) {
        return options.withName === false ? error.message || error.name : String(error);
    }

    // Pre-requisite: an object
    if (!isPlainObject(error)) {
        return controlReturn(String(error));
    }

    const errObj = error as object;

    // Handle nested errors
    if ("error" in errObj) {
        return extractErrorMessage(errObj.error, options);
    }

    // Handle Keycloak specific errors
    if ("errorMessage" in errObj) {
        return String(errObj.errorMessage);
    }

    // Handle OpenID interception
    if ("reason" in errObj && "params" in errObj) {
        const errOAuth = error as { type: string; reason: string; params?: unknown };

        if (
            errOAuth.type === "code_error" &&
            errOAuth.params &&
            typeof errOAuth.params === "object" &&
            "error" in errOAuth.params &&
            "error_description" in errOAuth.params
        ) {
            return `${String(errOAuth.params.error)}: ${String(errOAuth.params.error_description)}`;
        }

        return `${errOAuth.type}: ${errOAuth.reason}`;
    }

    // Handle objects with a message property
    if ("message" in errObj) {
        return String((errObj as { message: unknown }).message);
    }

    // Nothing found
    return controlReturn(undefined);
}
