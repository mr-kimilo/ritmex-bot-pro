1.我更新了api 信息，再次尝试浪头模式，至于获取k线失败、刷新账户信息，挂单信息，请查询aster的API，这个项目几个月前可以运行的，可能是aster有更新吧。
2.是否启动start.bat可以一段时间自启动，防止内存溢出？是否浪头模式不需要redis？下单或者平单之后调用API /notify/sendMessage，信息在api-info.md,告诉我
3.关闭正在运行的程序，用.\bat\start_wave_autorestart.bat启动，并测试消息通知，已经添加消息设置和启用通知
4.设置启动3秒钟选择，没选择默认启动浪头模式。刚刚收到了消息通知，内容编码有问题，[??] ???????? - ??: 2026-02-28 23:30:45，我需要的是当前订单变化情况以及当前账号余额，最近订单的收益。
5.bug fix,为什么我运行start_wave_autorestart.bat，会反复启动，本来已经成功了，又启动，而且里面有乱码。我将start_wave_autorestart.bat创建了快捷方式在桌面运行的。
6.✅ 已完成 - 检查浪头模式下单逻辑，是否还在使用MA参数下单
   问题: WaveEngine使用TrendEngine作为基础引擎，TrendEngine会自动启动基于SMA30均线的交易逻辑，导致浪头模式同时运行两套交易逻辑（浪头+MA）
   解决: 
   - 在TrendEngine添加disableAutoTrading选项，禁用自动MA交易
   - WaveEngine创建TrendEngine时传入{ disableAutoTrading: true }
   - 现在浪头模式只使用成交量和价格变化倍数进行交易决策，不再使用MA参数