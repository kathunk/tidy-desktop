/// Get system idle time in seconds on macOS using IOKit.
/// Returns 0 if idle time cannot be determined.
#[cfg(target_os = "macos")]
pub fn get_idle_seconds() -> u64 {
    use std::ffi::CStr;
    use std::ptr;

    // IOKit bindings
    extern "C" {
        fn IOServiceGetMatchingService(
            main_port: u32,
            matching: *const std::ffi::c_void,
        ) -> u32;
        fn IOServiceMatching(name: *const i8) -> *const std::ffi::c_void;
        fn IORegistryEntryCreateCFProperties(
            entry: u32,
            properties: *mut *const std::ffi::c_void,
            allocator: *const std::ffi::c_void,
            options: u32,
        ) -> i32;
        fn CFDictionaryGetValue(
            dict: *const std::ffi::c_void,
            key: *const std::ffi::c_void,
        ) -> *const std::ffi::c_void;
        fn CFNumberGetValue(
            number: *const std::ffi::c_void,
            the_type: i32,
            value_ptr: *mut i64,
        ) -> bool;
        fn CFRelease(cf: *const std::ffi::c_void);
        fn IOObjectRelease(object: u32) -> i32;
        fn CFStringCreateWithCString(
            alloc: *const std::ffi::c_void,
            c_str: *const i8,
            encoding: u32,
        ) -> *const std::ffi::c_void;
    }

    const K_CF_NUMBER_SINT64_TYPE: i32 = 4;
    const K_CF_STRING_ENCODING_UTF8: u32 = 0x08000100;
    const K_IO_MAIN_PORT_DEFAULT: u32 = 0;

    unsafe {
        let service_name = CStr::from_bytes_with_nul(b"IOHIDSystem\0").unwrap();
        let matching = IOServiceMatching(service_name.as_ptr());
        if matching.is_null() {
            return 0;
        }

        let service = IOServiceGetMatchingService(K_IO_MAIN_PORT_DEFAULT, matching);
        if service == 0 {
            return 0;
        }

        let mut properties: *const std::ffi::c_void = ptr::null();
        let result = IORegistryEntryCreateCFProperties(
            service,
            &mut properties,
            ptr::null(),
            0,
        );

        if result != 0 || properties.is_null() {
            IOObjectRelease(service);
            return 0;
        }

        let key_str = CStr::from_bytes_with_nul(b"HIDIdleTime\0").unwrap();
        let key = CFStringCreateWithCString(ptr::null(), key_str.as_ptr(), K_CF_STRING_ENCODING_UTF8);
        if key.is_null() {
            CFRelease(properties);
            IOObjectRelease(service);
            return 0;
        }

        let value = CFDictionaryGetValue(properties, key);
        CFRelease(key);

        let idle_ns = if !value.is_null() {
            let mut ns: i64 = 0;
            if CFNumberGetValue(value, K_CF_NUMBER_SINT64_TYPE, &mut ns) {
                ns
            } else {
                0
            }
        } else {
            0
        };

        CFRelease(properties);
        IOObjectRelease(service);

        // Convert nanoseconds to seconds
        (idle_ns / 1_000_000_000) as u64
    }
}

#[cfg(not(target_os = "macos"))]
pub fn get_idle_seconds() -> u64 {
    0
}
