Pod::Spec.new do |s|
  s.name           = 'PowerMode'
  s.version        = '0.1.0'
  s.summary        = 'Reports the OS battery-saver state'
  s.description    = 'Exposes iOS Low Power Mode to JavaScript, with change events.'
  s.author         = ''
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.license        = 'MIT'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.swift_version  = '5.9'

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,mm,swift}"
end
