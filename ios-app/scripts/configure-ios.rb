# Adds Penwise's native files to the Xcode project Capacitor generated, and sets app details.
# Run from ios-app/ after `npx cap add ios` / `npx cap sync ios`. Env: VERSION, BUILD, TEAM_ID, BUNDLE_ID
require 'xcodeproj'
require 'fileutils'

proj = Xcodeproj::Project.open('ios/App/App.xcodeproj')
target = proj.targets.find { |t| t.name == 'App' } or abort('App target not found')
group = proj.main_group.find_subpath('App', false) or abort('App group not found')

%w[PenwiseIAPPlugin.swift MainViewController.swift].each do |f|
  FileUtils.cp(File.join('native', f), File.join('ios/App/App', f))
  next if group.files.any? { |x| x.path == f }
  target.add_file_references([group.new_reference(f)])
end
target.add_system_framework('StoreKit') rescue nil

target.build_configurations.each do |c|
  s = c.build_settings
  s['PRODUCT_BUNDLE_IDENTIFIER'] = ENV['BUNDLE_ID'] || 'com.abdullahmuhy.penwise'
  s['MARKETING_VERSION'] = ENV['VERSION'] if ENV['VERSION'] && !ENV['VERSION'].empty?
  s['CURRENT_PROJECT_VERSION'] = ENV['BUILD'] if ENV['BUILD'] && !ENV['BUILD'].empty?
  s['DEVELOPMENT_TEAM'] = ENV['TEAM_ID'] if ENV['TEAM_ID'] && !ENV['TEAM_ID'].empty?
  s['CODE_SIGN_STYLE'] = 'Automatic'
  s['TARGETED_DEVICE_FAMILY'] = '1,2'            # iPhone and iPad
  s['IPHONEOS_DEPLOYMENT_TARGET'] = '15.0'       # StoreKit 2
  s['INFOPLIST_KEY_CFBundleDisplayName'] = 'Penwise'
end
proj.save

# Use MainViewController (registers the purchase plugin) instead of Capacitor's default
sb = 'ios/App/App/Base.lproj/Main.storyboard'
xml = File.read(sb)
xml = xml.gsub('customClass="CAPBridgeViewController" customModule="Capacitor"', 'customClass="MainViewController" customModule="App" customModuleProvider="target"')
File.write(sb, xml)
abort('Storyboard not updated') unless xml.include?('customClass="MainViewController"')
puts 'Xcode project configured'
